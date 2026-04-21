# SMT — Traffic Monitoring System

> **Capstone Project · Software Architecture 4 · JALA University**

An event-driven microservices architecture designed to monitor **200 IoT sensors** with a throughput of **4 million events per day** across Bolivia's major cities.

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Monorepo Structure](#monorepo-structure)
- [Technology Stack](#technology-stack)
- [Quick Start](#quick-start)
- [API Reference](#api-reference)
- [12-Factor App Compliance](#12-factor-app-compliance)
- [Observability](#observability)
- [Monitoring Dashboard](#monitoring-dashboard)

---

## Architecture Overview

```
IoT Sensors (200)
      │
      ▼
[API Gateway — Nginx :8080]    ← Round-Robin load balancer
      │
      ▼
[ingestion-service × 3]        ← Node.js / Express (3 replicas)
      │
      ▼
[RabbitMQ — traffic.events]    ← Fanout Exchange (event bus)
      │
      ├──► [alerts-service]    ← Speed violation detection (planned)
      └──► [metrics-service]   ← Time-series aggregation (planned)
```

All inter-service communication is **asynchronous** through the RabbitMQ event bus, ensuring loose coupling and horizontal scalability.

---

## Monorepo Structure

```
smt-capstone/
├── docker-compose.yml          # Local orchestrator (all services)
├── README.md
│
├── ingestion-service/          # Core microservice — Node.js + Express
│   ├── Dockerfile              # Multi-stage build (non-root user)
│   ├── .env.example            # Environment variable template
│   ├── package.json
│   └── src/
│       ├── server.js           # Express REST API + /metrics + /health
│       └── broker.js           # RabbitMQ connection, retry logic & publish
│
├── alerts-service/             # Planned — speed violation consumer
├── metrics-service/            # Planned — time-series aggregation consumer
│
├── nginx/
│   └── nginx.conf              # API Gateway — Round-Robin upstream config
│
├── dashboard/                  # Real-time monitoring UI (Next.js 14)
│   └── src/
│       └── components/
│           ├── Dashboard.tsx   # Main layout, KPIs, alerts feed, live logs
│           └── BoliviaMap.tsx  # Interactive SVG map (react-simple-maps)
│
└── postman/
    └── SMT_Collection.json     # Ready-to-import Postman collection
```

---

## Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| API Gateway | Nginx | Round-Robin load balancing across replicas |
| Ingestion Service | Node.js 18 + Express | REST endpoint for IoT sensor events |
| Event Bus | RabbitMQ 3 (management) | Fanout exchange `traffic.events` |
| Logging | Pino + pino-http | Structured JSON logs to `stdout` |
| Metrics | prom-client | Prometheus-compatible `/metrics` endpoint |
| Container Runtime | Docker + Compose | Local orchestration with health checks |
| Monitoring UI | Next.js 14 + Tailwind CSS | Simulated real-time dashboard |
| Map | react-simple-maps | Interactive Bolivia map (GeoJSON/TopoJSON) |

---

## Quick Start

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) ≥ 4.x
- Node.js ≥ 18 (for the dashboard only)

### 1. Clone and configure

```bash
git clone git@github.com:poliverdosantos/smt-capstone.git
cd smt-capstone

# Copy the environment template
cp ingestion-service/.env.example ingestion-service/.env
```

### 2. Start all services

```bash
docker-compose up --build
```

This starts:
- **RabbitMQ** on ports `5672` (AMQP) and `15672` (Management UI)
- **3 replicas** of the ingestion-service (internal, not directly exposed)
- **Nginx API Gateway** on port `8080`

### 3. Verify everything is running

```bash
# Health check via the API Gateway
curl http://localhost:8080/health

# Expected response:
# { "status": "ok", "broker": "connected", "uptime": 12.4 }
```

### 4. Start the monitoring dashboard

```bash
cd dashboard
npm install
npm run dev
# Open http://localhost:3000
```

---

## API Reference

All requests go through the **Nginx API Gateway on port `8080`**.

### `GET /health`

Returns the operational status of the service and its RabbitMQ connection.

```bash
curl http://localhost:8080/health
```

```json
{
  "status": "ok",
  "broker": "connected",
  "uptime": 45.2,
  "timestamp": "2026-04-21T15:30:00.000Z"
}
```

| Status | Meaning |
|---|---|
| `200 OK` | Service and broker are healthy |
| `503 Service Unavailable` | Broker connection lost |

---

### `POST /api/v1/ingest/vehicle`

Ingests a vehicle speed event from an IoT sensor.

```bash
curl -X POST http://localhost:8080/api/v1/ingest/vehicle \
  -H "Content-Type: application/json" \
  -d '{
    "sensorId": "S-LP-001",
    "plate":    "1823QFZ",
    "speed":    95,
    "limit":    80,
    "location": "Av. 6 de Agosto"
  }'
```

**Request body:**

| Field | Type | Required | Description |
|---|---|---|---|
| `sensorId` | string | Yes | Unique sensor identifier |
| `plate` | string | Yes | Vehicle license plate |
| `speed` | number | Yes | Measured speed in km/h |
| `limit` | number | Yes | Speed limit for the road segment |
| `location` | string | No | Street or avenue name |

**Response `202 Accepted`:**

```json
{
  "status": "accepted",
  "eventId": "evt_1713710523881",
  "publishedTo": "traffic.events"
}
```

---

### `GET /metrics`

Exposes Prometheus-compatible metrics for scraping.

```bash
curl http://localhost:8080/metrics
```

Key metrics exposed:

| Metric | Type | Description |
|---|---|---|
| `smt_events_ingested_total` | Counter | Total events received since startup |
| `smt_http_request_duration_seconds` | Histogram | Request latency by route and status |
| `smt_broker_connected` | Gauge | `1` = connected, `0` = disconnected |

---

### `GET /nginx-health`

Direct Nginx health probe (bypasses upstream services).

```bash
curl http://localhost:8080/nginx-health
# → 200 OK  "healthy"
```

---

## 12-Factor App Compliance

| # | Factor | Status | Implementation |
|---|---|---|---|
| I | Codebase | Implemented | Single Git repository, multiple deployable units |
| II | Dependencies | Implemented | All dependencies declared in `package.json`, no implicit globals |
| III | Config | Implemented | All configuration via environment variables (`.env` / `process.env`) |
| IV | Backing services | Implemented | RabbitMQ treated as an attached resource via `BROKER_URL` |
| VI | Processes | Implemented | Stateless service — no local disk, no shared memory between replicas |
| VIII | Concurrency | Implemented | Scaled horizontally via Docker Compose `deploy.replicas: 3` |
| IX | Disposability | Implemented | Graceful shutdown on `SIGINT` / `SIGTERM` — drains in-flight messages |
| XI | Logs | Implemented | Structured JSON logs via `pino` written to `stdout` only |

---

## Observability

### Structured Logging (Pino)

Every request and broker event emits a structured JSON log line to `stdout`:

```json
{
  "level": "info",
  "time":  1713710523881,
  "msg":   "Event published",
  "eventId": "evt_1713710523881",
  "exchange": "traffic.events",
  "plate": "1823QFZ",
  "speed": 95
}
```

### Prometheus Metrics

Add the following scrape config to your `prometheus.yml`:

```yaml
scrape_configs:
  - job_name: 'smt-ingestion'
    static_configs:
      - targets: ['localhost:8080']
    metrics_path: '/metrics'
```

### RabbitMQ Management UI

Access the management interface at **`http://localhost:15672`**

| Credential | Value |
|---|---|
| Username | `user` |
| Password | `password` |

---

## Monitoring Dashboard

A simulated real-time dashboard built with **Next.js 14** and **react-simple-maps**.

```
http://localhost:3000
```

**Features:**
- Interactive map of Bolivia with zoom, pan, and department borders
- Live KPI cards (total ingested events, violations, average speed)
- Real-time alert feed with plate, speed, and street location
- Live log console streaming `traffic.events` broker messages
- Health status badges for API Gateway, RabbitMQ, and InfluxDB

> **Note:** The dashboard runs in simulation mode with mock data. Real-time integration with the backend metrics endpoint is planned for a future milestone.

---

## Environment Variables

Copy `.env.example` to `.env` before starting the ingestion service:

```bash
PORT=3000
BROKER_URL=amqp://user:password@rabbitmq:5672
EXCHANGE_NAME=traffic.events
LOG_LEVEL=info
```

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP server port |
| `BROKER_URL` | — | RabbitMQ AMQP connection string |
| `EXCHANGE_NAME` | `traffic.events` | Fanout exchange name |
| `LOG_LEVEL` | `info` | Pino log level (`trace`, `debug`, `info`, `warn`, `error`) |

---

## Roadmap

- [ ] **alerts-service** — RabbitMQ consumer for speed violation detection and notification
- [ ] **metrics-service** — Consumer that aggregates events into InfluxDB time-series
- [ ] **InfluxDB + Grafana** — Production-grade metrics visualization
- [ ] **Dashboard integration** — Connect UI to live Prometheus / InfluxDB endpoints
- [ ] **CI/CD pipeline** — GitHub Actions for Docker image build and push

---

<p align="center">
  JALA University · Software Architecture 4 · 2026
</p>
