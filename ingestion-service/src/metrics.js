'use strict';

// ================================================
// src/metrics.js
// Métricas en formato Prometheus (CNCF standard)
// Compatible con Prometheus scraping y Grafana dashboards
// ================================================
const client = require('prom-client');

// Habilitar métricas por defecto de Node.js:
// process_cpu_seconds_total, process_resident_memory_bytes,
// nodejs_heap_size_used_bytes, nodejs_eventloop_lag_seconds, etc.
const register = new client.Registry();
client.collectDefaultMetrics({
  register,
  prefix: 'smt_',   // Namespace para distinguir métricas del proyecto
  labels: { service: 'ingestion-service' },
});

// ================================================
// MÉTRICA PERSONALIZADA: Contador de eventos ingestados
// Nomenclatura estándar: <namespace>_<nombre>_<unidad>_total
// ================================================
const eventsIngestedCounter = new client.Counter({
  name: 'smt_events_ingested_total',
  help: 'Número total de eventos de vehículo aceptados y publicados a RabbitMQ',
  labelNames: ['sensor_id', 'is_over_limit'],
  registers: [register],
});

// ================================================
// MÉTRICA PERSONALIZADA: Histograma de duración de requests
// Permite calcular latencias P50, P90, P99
// ================================================
const requestDurationHistogram = new client.Histogram({
  name: 'smt_http_request_duration_seconds',
  help: 'Duración de las peticiones HTTP en segundos',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 2, 5],
  registers: [register],
});

// ================================================
// MÉTRICA PERSONALIZADA: Gauge de estado del broker
// 1 = conectado, 0 = desconectado
// ================================================
const brokerStatusGauge = new client.Gauge({
  name: 'smt_broker_connected',
  help: 'Estado de la conexión con RabbitMQ (1=conectado, 0=desconectado)',
  registers: [register],
});

module.exports = {
  register,
  eventsIngestedCounter,
  requestDurationHistogram,
  brokerStatusGauge,
};
