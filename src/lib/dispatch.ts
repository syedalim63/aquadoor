/** AquaDoor fixed dispatch origin for road-distance and route assistance. */
export const DISPATCH_POINT = {
  name: "SM RO Water",
  address: "Mittoor, Chittoor, Andhra Pradesh, India",
  latitude: 13.21242684302171,
  longitude: 79.10164710654728,
} as const;

/** Approximate area centres for route ordering only; confirm exact address with customer. */
export const AREA_CENTRES: Record<string, { latitude: number; longitude: number }> = {
  "Mittoor": { latitude: 13.2118, longitude: 79.10161 },
  "Chittoor Town": { latitude: 13.20604, longitude: 79.08833 },
  "Dwarakanagar": { latitude: 13.22196, longitude: 79.09727 },
  "Greamspet": { latitude: 13.19255, longitude: 79.09271 },
  "Murakambattu": { latitude: 13.24662, longitude: 79.11786 },
};

export function areaDistanceKm(area: string): number | null {
  const centre = AREA_CENTRES[area];
  if (!centre) return null;
  const rad = Math.PI / 180;
  const dLat = (centre.latitude - DISPATCH_POINT.latitude) * rad;
  const dLon = (centre.longitude - DISPATCH_POINT.longitude) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(DISPATCH_POINT.latitude * rad) * Math.cos(centre.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function distanceKm(a:{latitude:number;longitude:number},b:{latitude:number;longitude:number}){ const rad=Math.PI/180; const dLat=(b.latitude-a.latitude)*rad; const dLon=(b.longitude-a.longitude)*rad; const x=Math.sin(dLat/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin(dLon/2)**2; return 6371*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x)); }
