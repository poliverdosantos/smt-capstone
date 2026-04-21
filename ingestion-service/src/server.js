'use strict';

// ================================================
// Factor III: Config via variables de entorno
// ================================================
require('dotenv').config();

const express = require('express');
const pinoHttp = require('pino-http');
const logger = require('./logger');
const { connectWithRetry, publishEvent, closeConnection, getBrokerStatus } = require('./broker');
const { register, eventsIngestedCounter, requestDurationHistogram } = require('./metrics');

const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

const app = express();
app.use(express.json());

// ================================================
// Middleware: HTTP logging estructurado con pino-http
// Factor XI: Logs como stream de eventos a stdout
// Formato JSON con request_id, method, url, status, latencia
// ================================================
app.use(pinoHttp({ logger }));

// ================================================
// Middleware: Histograma de duración de requests
// Mide latencia end-to-end por ruta y método
// ================================================
app.use((req, res, next) => {
  const end = requestDurationHistogram.startTimer({
    method: req.method,
    route: req.path,
  });
  res.on('finish', () => {
    end({ status_code: res.statusCode });
  });
  next();
});

// ================================================
// GET /health
// Health check ACTIVO: verifica estado real de RabbitMQ
// HTTP 200 → todo OK | HTTP 503 → broker caído
// Usado por Docker/K8s para routing y auto-healing
// ================================================
app.get('/health', (_req, res) => {
  const brokerConnected = getBrokerStatus();

  const payload = {
    status: brokerConnected ? 'healthy' : 'degraded',
    service: 'ingestion-service',
    timestamp: new Date().toISOString(),
    components: {
      rabbitmq: {
        status: brokerConnected ? 'connected' : 'disconnected',
      },
    },
  };

  if (!brokerConnected) {
    logger.warn('Health check: RabbitMQ desconectado. Retornando 503.');
    return res.status(503).json(payload);
  }

  return res.status(200).json(payload);
});

// ================================================
// GET /metrics
// Expone métricas en formato Prometheus text/plain
// Compatible con cualquier scraper de métricas CNCF
// ================================================
app.get('/metrics', async (_req, res) => {
  try {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  } catch (err) {
    logger.error({ err: err.message }, 'Error al obtener métricas de Prometheus.');
    res.status(500).end();
  }
});

// ================================================
// POST /api/v1/ingest/vehicle
// Recibe evento de sensor IoT, publica en RabbitMQ
// Factor VI: Stateless - no persiste estado localmente
// ================================================
app.post('/api/v1/ingest/vehicle', (req, res) => {
  const { sensorId, plate, speed, limit } = req.body;

  // Validación del payload de entrada
  if (!sensorId || !plate || speed === undefined || limit === undefined) {
    logger.warn({ body: req.body }, 'Payload de ingesta inválido recibido.');
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Payload inválido. Se requieren: sensorId, plate, speed, limit.',
    });
  }

  if (typeof speed !== 'number' || typeof limit !== 'number') {
    logger.warn({ sensorId, speed, limit }, 'Tipos de dato inválidos en speed o limit.');
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Los campos speed y limit deben ser de tipo number.',
    });
  }

  const isOverLimit = speed > limit;

  // Construir el evento enriquecido para el bus de mensajería
  const event = {
    sensorId,
    plate,
    speed,
    limit,
    isOverLimit,
    ingestedAt: new Date().toISOString(),
  };

  try {
    publishEvent(event);

    // Incrementar contador de métricas con labels descriptivos
    eventsIngestedCounter.inc({
      sensor_id: sensorId,
      is_over_limit: String(isOverLimit),
    });

    logger.info({ sensorId, plate, speed, limit, isOverLimit }, 'Evento de vehículo publicado exitosamente.');

    // HTTP 202: Respuesta rápida al sensor IoT; el procesamiento lo hace el consumer
    return res.status(202).json({
      status: 'accepted',
      message: 'Evento recibido y encolado para procesamiento.',
      eventId: `${sensorId}-${Date.now()}`,
    });
  } catch (err) {
    logger.error({ err: err.message, sensorId }, 'Error al publicar evento en RabbitMQ.');
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Bus de mensajería no disponible. Reintente en un momento.',
    });
  }
});

// ================================================
// Middleware: Manejo de rutas no encontradas
// ================================================
app.use((req, res) => {
  logger.warn({ method: req.method, url: req.url }, 'Ruta no encontrada.');
  res.status(404).json({ error: 'Not Found' });
});

// ================================================
// Arranque del servidor
// ================================================
let server;

async function start() {
  try {
    await connectWithRetry();

    server = app.listen(PORT, () => {
      logger.info({ port: PORT, env: NODE_ENV }, 'Ingestion Service iniciado.');
    });
  } catch (err) {
    logger.fatal({ err: err.message }, 'Error fatal al iniciar el servidor.');
    process.exit(1);
  }
}

// ================================================
// Graceful Shutdown - Factor IX: Disposability
// SIGINT (Ctrl+C) | SIGTERM (Docker stop / K8s)
// ================================================
async function gracefulShutdown(signal) {
  logger.info({ signal }, 'Señal recibida. Iniciando apagado elegante...');

  server.close(async () => {
    logger.info('Servidor HTTP cerrado. Cerrando conexión al broker...');
    await closeConnection();
    logger.info('Apagado completado.');
    process.exit(0);
  });

  setTimeout(() => {
    logger.error('Apagado forzado por timeout de 10s.');
    process.exit(1);
  }, 10000);
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

start();
