'use client';

import React, { useState, useEffect, useCallback } from 'react';

import {
  Activity, MapPin, AlertOctagon, Terminal,
  Send, Server, Database, ShieldAlert, Cpu,
  TrendingUp, Gauge, Radio,
} from 'lucide-react';
import { CITIES } from '@/lib/cities';

import BoliviaMap from '@/components/BoliviaMap';


// ─── Types ───────────────────────────────────────────────────────────────────
interface LogEntry {
  id: number; time: string; type: 'INFO' | 'WARN';
  source: string; text: string; color: string; highlight?: boolean;
}
interface AlertEntry {
  id: number; time: string; location: string;
  plate: string; speed: number; limit: number;
  street: string;  // Avenida / punto del sensor donde se detectó la infracción
}

// ─── Avenidas reales por ciudad ──────────────────────────────────────────────
const STREETS: Record<string, string[]> = {
  LPZ: [
    'Av. 6 de Agosto', 'Av. Arce', 'Av. Camacho', 'Av. Montes',
    'Av. Mariscal Santa Cruz', 'Calle Loayza', 'Av. Villazón',
  ],
  CBA: [
    'Av. Blanco Galindo', 'Av. Heroínas', 'Av. Oquendo',
    'Av. Aniceto Arce', 'Av. América', 'Calle Baptista',
  ],
  SCZ: [
    'Av. Cañoto', 'Av. Cristo Redentor', 'Av. Roca y Coronado',
    'Av. Alemana', 'Av. Banzer', 'Calle Sucre',
  ],
  ORU: [
    'Av. 6 de Octubre', 'Calle Bolívar', 'Av. Potosí',
    'Av. Pagador', 'Calle Junín',
  ],
  PTS: [
    'Av. Villazón', 'Calle Padilla', 'Av. Antofagasta',
    'Av. Universitaria', 'Calle Oruro',
  ],
};

function pickStreet(cityId: string): string {
  const list = STREETS[cityId] ?? ['Av. Principal'];
  return list[Math.floor(Math.random() * list.length)];
}


// ─── Helpers ─────────────────────────────────────────────────────────────────
function generatePlate(): string {
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', N = '0123456789';
  let p = '';
  for (let i = 0; i < 4; i++) p += N[Math.floor(Math.random() * N.length)];
  for (let i = 0; i < 3; i++) p += L[Math.floor(Math.random() * L.length)];
  return p;
}
function getTimestamp(): string {
  const n = new Date();
  return [n.getHours(), n.getMinutes(), n.getSeconds()]
    .map((v) => v.toString().padStart(2, '0')).join(':')
    + '.' + n.getMilliseconds().toString().padStart(3, '0');
}

// ─── KPI Card ────────────────────────────────────────────────────────────────
function KpiCard({
  icon, label, value, valueClass, sub, subClass,
}: {
  icon: React.ReactNode; label: string; value: string;
  valueClass?: string; sub?: string; subClass?: string;
}) {
  return (
    <div className="bg-[#13152a] border border-indigo-900/40 rounded-xl p-4 flex items-center gap-4 hover:border-violet-700/50 transition-colors">
      <div className="p-3 bg-indigo-950/70 rounded-lg border border-indigo-800/30 shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold text-indigo-400/70 tracking-widest uppercase mb-0.5 truncate">{label}</p>
        <p className={`text-2xl font-light font-mono leading-none ${valueClass ?? 'text-slate-100'}`}>{value}</p>
        {sub && <p className={`text-[11px] font-mono mt-1 ${subClass ?? 'text-indigo-500'}`}>{sub}</p>}
      </div>
    </div>
  );
}

// ─── Health Badge ─────────────────────────────────────────────────────────────
function HealthBadge({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2 bg-[#0f1122] px-3 py-2 rounded-lg border border-indigo-900/30">
      {icon}
      <span className="text-xs text-indigo-300/70">{label}</span>
      <span className="ml-auto flex items-center gap-1.5 text-[10px] text-emerald-400 font-mono">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> UP
      </span>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const [ingestedEvents, setIngestedEvents] = useState(4_120_550);
  const [violations, setViolations]         = useState(1_240);
  const [avgSpeed, setAvgSpeed]             = useState(65);
  const [activeNodes, setActiveNodes]       = useState<string[]>([]);
  const [liveFeed, setLiveFeed]             = useState<LogEntry[]>([
    { id: 1, time: '11:41:05', type: 'INFO', source: 'RABBITMQ', color: 'text-indigo-400',
      text: 'Consumidor [metrics-service] conectado a traffic.events' },
    { id: 2, time: '11:41:02', type: 'INFO', source: 'RABBITMQ', color: 'text-indigo-400',
      text: 'Consumidor [alerts-service] conectado a traffic.events' },
  ]);
  const [alertsFeed, setAlertsFeed] = useState<AlertEntry[]>([]);

  const processEvent = useCallback((isViolation = false, isManual = false) => {
    const city  = CITIES[Math.floor(Math.random() * CITIES.length)];
    const speed = isViolation
      ? Math.floor(Math.random() * 40) + 85
      : Math.floor(Math.random() * 30) + 40;
    const plate = generatePlate();
    const time  = getTimestamp();

    setIngestedEvents((p) => p + 1);
    if (isViolation) setViolations((p) => p + 1);

    setActiveNodes((p) => [...p, city.id]);
    setTimeout(() => setActiveNodes((p) => p.filter((id) => id !== city.id)), 600);

    setLiveFeed((p) => [{
      id: Date.now(), time,
      type: (isViolation ? 'WARN' : 'INFO') as LogEntry['type'],
      source: `INGEST-${city.id}`,
      text: `[${plate}] Vel: ${speed}km/h${isManual ? ' (MANUAL)' : ''}`,
      color: isViolation ? 'text-amber-400' : 'text-indigo-300/60',
      highlight: isManual,
    }, ...p].slice(0, 30));

    if (isViolation) {
      const street = pickStreet(city.id);
      setAlertsFeed((p) => [{
        id: Date.now() + 1, time, location: city.name, plate, speed, limit: 80, street,
      }, ...p].slice(0, 10));
    }

  }, []);

  useEffect(() => {
    const iv = setInterval(() => {
      if (Math.random() > 0.3) processEvent(Math.random() > 0.9);
      setAvgSpeed((p) => {
        const d = Math.random() > 0.7 ? (Math.random() > 0.5 ? 1 : -1) : 0;
        return Math.min(75, Math.max(55, p + d));
      });
    }, 800);
    return () => clearInterval(iv);
  }, [processEvent]);

  return (
    <div className="flex flex-col h-screen bg-[#0d0f1a] text-slate-300 font-sans overflow-hidden">

      {/* ── NAVBAR ── */}
      <header className="h-14 border-b border-indigo-900/40 bg-[#0f1122]/80 flex items-center justify-between px-5 backdrop-blur-sm z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-1.5 bg-violet-950 rounded-lg border border-violet-800/50">
            <Cpu className="text-violet-400" size={20} />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-100 tracking-wide">SMT Capstone</h1>
            <p className="text-[9px] text-violet-400/70 font-mono tracking-widest">
              SISTEMA DE MONITOREO DE TRÁFICO — BOLIVIA
            </p>
          </div>
        </div>

        {/* Health badges inline in navbar */}
        <div className="hidden lg:flex items-center gap-2">
          <HealthBadge icon={<Server size={13} className="text-violet-500" />}   label="API Gateway" />
          <HealthBadge icon={<Activity size={13} className="text-violet-500" />} label="RabbitMQ" />
          <HealthBadge icon={<Database size={13} className="text-violet-500" />} label="InfluxDB" />
        </div>

        {/* Demo controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => processEvent(false, true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-950/60 hover:bg-violet-900/60 text-violet-300 rounded-lg transition-colors text-xs font-medium border border-violet-800/40 hover:border-violet-600/60"
          >
            <Send size={12} /> Enviar Evento
          </button>
          <button
            onClick={() => processEvent(true, true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-950/40 hover:bg-amber-900/40 text-amber-400 rounded-lg transition-colors text-xs font-medium border border-amber-900/40 hover:border-amber-600/50"
          >
            <AlertOctagon size={12} /> Forzar Infracción
          </button>
        </div>
      </header>

      {/* ── KPI ROW ── */}
      <div className="shrink-0 grid grid-cols-2 md:grid-cols-4 gap-3 px-4 pt-3 pb-0">
        <KpiCard
          icon={<TrendingUp size={18} className="text-violet-400" />}
          label="Total Ingesta Hoy"
          value={ingestedEvents.toLocaleString('es-BO')}
          sub="▲ +12% vs ayer"
          subClass="text-emerald-500/80"
        />
        <KpiCard
          icon={<AlertOctagon size={18} className="text-amber-400" />}
          label="Infracciones"
          value={violations.toLocaleString('es-BO')}
          valueClass="text-amber-400"
          sub="Umbral: 80 km/h"
          subClass="text-amber-600/70"
        />
        <KpiCard
          icon={<Gauge size={18} className="text-violet-400" />}
          label="Velocidad Promedio"
          value={`${avgSpeed} km/h`}
          valueClass="text-violet-300"
          sub="Límite nacional: 80 km/h"
        />
        <KpiCard
          icon={<Radio size={18} className="text-emerald-400" />}
          label="Sensores Activos"
          value="200"
          valueClass="text-emerald-400"
          sub="5 ciudades monitoreadas"
        />
      </div>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 grid grid-cols-12 gap-3 p-4 overflow-hidden min-h-0">

        {/* LEFT + CENTER: Map taking most space */}
        <section className="col-span-12 md:col-span-7 bg-[#0f1122] border border-indigo-900/40 rounded-xl overflow-hidden flex flex-col min-h-0">
          <div className="px-4 py-2.5 border-b border-indigo-900/30 shrink-0 flex items-center justify-between">
            <h3 className="text-[10px] font-semibold text-indigo-400/70 tracking-widest flex items-center gap-2">
              <MapPin size={12} className="text-violet-500" /> DISTRIBUCIÓN DE SENSORES — BOLIVIA
            </h3>
            <span className="text-[9px] font-mono text-indigo-600">LIVE · {activeNodes.length > 0 ? `EVENTO EN ${activeNodes.join(', ')}` : 'MONITOREANDO'}</span>
          </div>
          <div className="flex-1 min-h-0 relative">
            <BoliviaMap activeNodeIds={activeNodes} />
          </div>
        </section>

        {/* RIGHT: Alerts + Logs stacked */}
        <div className="col-span-12 md:col-span-5 flex flex-col gap-3 min-h-0 overflow-hidden">

          {/* Alerts */}
          <section className="h-[45%] bg-[#0f1122] border border-indigo-900/40 rounded-xl flex flex-col overflow-hidden">
            <div className="px-4 py-2.5 border-b border-indigo-900/30 shrink-0">
              <h3 className="text-[10px] font-semibold text-amber-500/80 tracking-widest flex items-center gap-2">
                <ShieldAlert size={12} /> ALERTAS — ALERTS-SERVICE
              </h3>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
              {alertsFeed.length === 0 && (
                <p className="text-[11px] text-indigo-800 text-center mt-6 font-mono tracking-wide">
                  Esperando eventos del broker…
                </p>
              )}
              {alertsFeed.map((a) => (
                <div
                  key={a.id}
                  className="bg-amber-950/10 border border-amber-900/30 border-l-2 border-l-amber-500 p-2.5 rounded-lg animate-slide-in"
                >
                  {/* Fila 1: timestamp + ciudad */}
                  <div className="flex justify-between items-center text-[10px] mb-1">
                    <span className="text-indigo-500 font-mono">{a.time}</span>
                    <span className="bg-indigo-950/60 border border-indigo-800/30 px-2 py-0.5 rounded text-violet-400/80 font-mono text-[10px]">
                      {a.location}
                    </span>
                  </div>
                  {/* Fila 2: avenida del sensor */}
                  <div className="flex items-center gap-1.5 mb-2">
                    <MapPin size={9} className="text-amber-600/70 shrink-0" />
                    <span className="text-[10px] font-mono text-amber-500/80 truncate">{a.street}</span>
                  </div>
                  {/* Fila 3: placa + velocidad */}
                  <div className="flex justify-between items-center">
                    <span className="text-indigo-300 text-sm">
                      <span className="text-indigo-500 text-[10px]">PLACA </span>
                      <strong className="text-slate-100 font-mono">{a.plate}</strong>
                    </span>
                    <span className="text-amber-400 font-bold text-base font-mono">
                      {a.speed}<span className="text-[10px] font-normal text-amber-600 ml-1">km/h</span>
                    </span>
                  </div>
                </div>

              ))}
            </div>
          </section>

          {/* Log console */}
          <section className="flex-1 bg-[#090b14] border border-indigo-900/40 rounded-xl flex flex-col overflow-hidden font-mono relative min-h-0">
            <div className="px-4 py-2.5 border-b border-indigo-900/30 shrink-0">
              <h3 className="text-[10px] font-semibold text-indigo-500/70 tracking-widest flex items-center gap-2">
                <Terminal size={12} className="text-violet-500" /> TAIL LOGS — TRAFFIC.EVENTS
              </h3>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-2 text-[10.5px] leading-5 custom-scrollbar">
              {liveFeed.map((log) => (
                <div
                  key={log.id}
                  className={`flex gap-2 py-[2px] rounded ${log.highlight ? 'bg-violet-950/30' : 'hover:bg-indigo-950/30'} transition-colors`}
                >
                  <span className="text-indigo-800 shrink-0">[{log.time}]</span>
                  <span className={`shrink-0 w-8 font-bold ${log.type === 'WARN' ? 'text-amber-500' : 'text-violet-600'}`}>
                    {log.type}
                  </span>
                  <span className="text-indigo-700 shrink-0">[{log.source}]</span>
                  <span className={`${log.color} break-all`}>{log.text}</span>
                </div>
              ))}
            </div>
            <div className="absolute bottom-0 left-0 right-0 h-6 bg-gradient-to-t from-[#090b14] to-transparent pointer-events-none" />
          </section>
        </div>
      </main>
    </div>
  );
}
