'use strict';

// ================================================
// src/logger.js
// Factor XI: Logs estructurados en JSON a stdout
// Se usa pino por su rendimiento superior en producción
// ================================================
const pino = require('pino');

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  // En desarrollo, usar pretty-print; en producción JSON puro a stdout
  transport: process.env.NODE_ENV !== 'production'
    ? { target: 'pino-pretty', options: { colorize: true } }
    : undefined,
  base: {
    service: 'ingestion-service',
    env: process.env.NODE_ENV || 'development',
  },
});

module.exports = logger;
