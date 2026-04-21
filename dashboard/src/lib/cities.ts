// Archivo de datos puro — sin imports de Leaflet
// Exportado de forma separada para evitar que Next.js ejecute
// leaflet/dist/leaflet.css en el servidor (ReferenceError: window)

export interface CityNode {
  id: string;
  name: string;
  coords: [number, number]; // [lat, lng]
}

export const CITIES: CityNode[] = [
  { id: 'LPZ', name: 'La Paz',     coords: [-16.5,  -68.15] },
  { id: 'CBA', name: 'Cochabamba', coords: [-17.39, -66.16] },
  { id: 'SCZ', name: 'Santa Cruz', coords: [-17.79, -63.18] },
  { id: 'ORU', name: 'Oruro',      coords: [-17.97, -67.11] },
  { id: 'PTS', name: 'Potosí',     coords: [-19.58, -65.75] },
];
