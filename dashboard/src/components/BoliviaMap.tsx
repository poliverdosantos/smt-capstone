'use client';

import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
} from 'react-simple-maps';
import { CITIES } from '@/lib/cities';

// ── GeoJSON con el mapa mundial (topojson) vía jsDelivr CDN ────────────────
// react-simple-maps lo carga de forma asíncrona en el cliente
const GEO_URL =
  'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json';

// ID numérico ISO 3166-1 de Bolivia en el topojson de Natural Earth
const BOLIVIA_ISO_NUM = '068';

interface BoliviaMapProps {
  activeNodeIds: string[];
}

export default function BoliviaMap({ activeNodeIds }: BoliviaMapProps) {
  return (
    <div
      className="absolute inset-0 flex items-center justify-center"
      style={{
        background:
          'radial-gradient(ellipse 65% 60% at 38% 52%, rgba(55,20,140,0.14) 0%, transparent 70%)',
        backgroundColor: '#0a0c1a',
      }}
    >
      <ComposableMap
        // Proyección Mercator centrada en Bolivia
        projection="geoMercator"
        projectionConfig={{
          center: [-64.5, -17.5],
          scale: 1750,
        }}
        width={500}
        height={480}
        style={{ width: '100%', height: '100%' }}
      >
        {/* ── Países ── */}
        <Geographies geography={GEO_URL}>
          {({ geographies }) =>
            geographies.map((geo) => {
              const isBolivia = geo.id === BOLIVIA_ISO_NUM;
              return (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  fill={
                    isBolivia
                      ? 'rgba(55, 28, 140, 0.35)'
                      : 'rgba(13, 15, 30, 0.9)'
                  }
                  stroke={
                    isBolivia
                      ? 'rgba(167, 139, 250, 0.65)'
                      : 'rgba(30, 27, 60, 0.6)'
                  }
                  strokeWidth={isBolivia ? 1.2 : 0.4}
                  style={{
                    default:  { outline: 'none' },
                    hover:    { outline: 'none', fill: isBolivia ? 'rgba(79,46,180,0.45)' : undefined },
                    pressed:  { outline: 'none' },
                  }}
                />
              );
            })
          }
        </Geographies>

        {/* ── Marcadores de ciudades ── */}
        {CITIES.map((city) => {
          const isActive = activeNodeIds.includes(city.id);
          // react-simple-maps usa [longitude, latitude]
          const coordinates: [number, number] = [city.coords[1], city.coords[0]];

          return (
            <Marker key={city.id} coordinates={coordinates}>
              {/* Anillo de pulso al recibir evento */}
              {isActive && (
                <circle
                  r={18}
                  fill="none"
                  stroke="rgba(196, 181, 253, 0.45)"
                  strokeWidth={1.5}
                >
                  <animate
                    attributeName="r"
                    from="6"
                    to="22"
                    dur="0.55s"
                    fill="freeze"
                  />
                  <animate
                    attributeName="opacity"
                    from="0.8"
                    to="0"
                    dur="0.55s"
                    fill="freeze"
                  />
                </circle>
              )}

              {/* Punto principal */}
              <circle
                r={isActive ? 6 : 4.5}
                fill={isActive ? '#ede9fe' : '#7c3aed'}
                stroke={isActive ? '#a78bfa' : '#4c1d95'}
                strokeWidth={isActive ? 2 : 1.2}
                style={{
                  filter: isActive
                    ? 'drop-shadow(0 0 6px rgba(196,181,253,0.9))'
                    : 'drop-shadow(0 0 3px rgba(124,58,237,0.6))',
                  transition: 'all 0.15s ease',
                  cursor: 'default',
                }}
              />

              {/* Nombre de la ciudad */}
              <text
                textAnchor="middle"
                y={-11}
                style={{
                  fontSize: '7.5px',
                  fontFamily: 'ui-monospace, monospace',
                  fill: isActive ? '#c4b5fd' : 'rgba(148,163,184,0.65)',
                  transition: 'fill 0.15s ease',
                  pointerEvents: 'none',
                  userSelect: 'none',
                }}
              >
                {city.name}
              </text>
            </Marker>
          );
        })}
      </ComposableMap>
    </div>
  );
}
