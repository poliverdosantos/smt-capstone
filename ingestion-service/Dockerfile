# ================================================
# Dockerfile - Ingestion Service (SMT)
# Multi-stage build optimizado para producción
# ================================================

# --- Stage 1: Dependencies ---
FROM node:18-alpine AS deps
WORKDIR /usr/src/app

# Copiar solo manifests primero para aprovechar cache de capas
COPY package*.json ./
RUN npm install --omit=dev

# --- Stage 2: Production image ---
FROM node:18-alpine AS runner
WORKDIR /usr/src/app

# Factor XI: Logs - No instalar PM2 ni demonios; el proceso escribe a stdout
# Principio de mínimo privilegio: usuario no-root
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Copiar node_modules del stage anterior
COPY --from=deps /usr/src/app/node_modules ./node_modules

# Copiar el código fuente
COPY src/ ./src/

# Copiar package.json para metadatos
COPY package.json ./

# Cambiar al usuario sin privilegios
USER appuser

EXPOSE 3000

# Factor VI: Stateless processes - El proceso es el único artefacto de ejecución
CMD ["node", "src/server.js"]
