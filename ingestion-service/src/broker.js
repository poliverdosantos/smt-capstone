'use strict';

require('dotenv').config();
const amqp = require('amqplib');
const logger = require('./logger');
const { brokerStatusGauge } = require('./metrics');

// ================================================
// Factor III: Toda la config viene del entorno
// ================================================
const BROKER_URL = process.env.BROKER_URL || 'amqp://user:password@localhost:5672';
const EXCHANGE_NAME = process.env.EXCHANGE_NAME || 'traffic.events';
const EXCHANGE_TYPE = 'fanout';

const MAX_RETRIES = 10;
const RETRY_DELAY_MS = 3000;

let connection = null;
let channel = null;
let isConnected = false;

/**
 * Conecta a RabbitMQ con lógica de reintentos.
 * Factor IV: Resiliencia ante servicios de respaldo no disponibles al arranque.
 */
async function connectWithRetry(attempt = 1) {
  try {
    logger.info({ attempt, maxRetries: MAX_RETRIES }, 'Intentando conexión a RabbitMQ...');
    connection = await amqp.connect(BROKER_URL);
    channel = await connection.createChannel();

    // Declarar el exchange fanout (durable), sobrevive reinicios del broker
    await channel.assertExchange(EXCHANGE_NAME, EXCHANGE_TYPE, { durable: true });

    isConnected = true;
    brokerStatusGauge.set(1);
    logger.info({ exchange: EXCHANGE_NAME, type: EXCHANGE_TYPE }, 'Conectado a RabbitMQ exitosamente.');

    connection.on('error', (err) => {
      logger.error({ err: err.message }, 'Error en conexión RabbitMQ.');
      isConnected = false;
      brokerStatusGauge.set(0);
      scheduleReconnect();
    });

    connection.on('close', () => {
      logger.warn('Conexión a RabbitMQ cerrada. Programando reconexión...');
      isConnected = false;
      brokerStatusGauge.set(0);
      scheduleReconnect();
    });

  } catch (err) {
    isConnected = false;
    brokerStatusGauge.set(0);
    if (attempt >= MAX_RETRIES) {
      logger.fatal({ err: err.message }, 'No se pudo conectar a RabbitMQ. Abortando proceso.');
      process.exit(1);
    }
    logger.warn({ err: err.message, retryInMs: RETRY_DELAY_MS }, 'Conexión fallida. Reintentando...');
    await sleep(RETRY_DELAY_MS);
    return connectWithRetry(attempt + 1);
  }
}

function scheduleReconnect() {
  connection = null;
  channel = null;
  setTimeout(() => connectWithRetry(), RETRY_DELAY_MS);
}

/**
 * Publica un evento en el exchange de RabbitMQ.
 * @param {object} event - Objeto del evento a publicar
 * @returns {boolean} true si fue encolado correctamente
 */
function publishEvent(event) {
  if (!channel) {
    throw new Error('Canal de RabbitMQ no disponible.');
  }

  const payload = Buffer.from(JSON.stringify(event));

  logger.debug({ exchange: EXCHANGE_NAME, event }, 'Publicando evento en RabbitMQ.');

  return channel.publish(EXCHANGE_NAME, '', payload, {
    persistent: true,
    contentType: 'application/json',
    timestamp: Date.now(),
  });
}

/**
 * Cierra la conexión de forma elegante (Graceful Shutdown).
 */
async function closeConnection() {
  try {
    if (channel) {
      await channel.close();
      logger.info('Canal RabbitMQ cerrado.');
    }
    if (connection) {
      await connection.close();
      logger.info('Conexión a RabbitMQ cerrada.');
    }
    isConnected = false;
    brokerStatusGauge.set(0);
  } catch (err) {
    logger.error({ err: err.message }, 'Error al cerrar conexión RabbitMQ.');
  }
}

/**
 * Retorna el estado de la conexión al broker.
 * Usado por /health para health checks activos.
 */
function getBrokerStatus() {
  return isConnected;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = {
  connectWithRetry,
  publishEvent,
  closeConnection,
  getBrokerStatus,
};
