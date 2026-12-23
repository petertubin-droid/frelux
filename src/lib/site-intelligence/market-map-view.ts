/**
 * Where the site-picker map opens before a point is chosen.
 *
 * The page used to open on Nigeria for every visitor, so someone in Canada
 * or Japan began by panning across the world. Each market now opens on its
 * own country at a zoom that shows the whole of it; a market without an
 * entry (a future one) opens on a world view rather than on another country.
 *
 * Centres are approximate geographic centres, chosen for framing only. They
 * are never used as a site location, a weather point or a price region.
 */
export interface MarketMapView {
  lat: number;
  lon: number;
  zoom: number;
}

export const WORLD_MAP_VIEW: MarketMapView = { lat: 20, lon: 0, zoom: 2 };

export const MARKET_MAP_VIEWS: Readonly<Record<string, MarketMapView>> = {
  AE: { lat: 24.0, lon: 54.0, zoom: 6 },
  AT: { lat: 47.6, lon: 14.1, zoom: 6 },
  AU: { lat: -25.3, lon: 133.8, zoom: 3 },
  BE: { lat: 50.6, lon: 4.6, zoom: 7 },
  BR: { lat: -14.2, lon: -51.9, zoom: 3 },
  CA: { lat: 56.1, lon: -106.3, zoom: 3 },
  CH: { lat: 46.8, lon: 8.2, zoom: 7 },
  CI: { lat: 7.5, lon: -5.5, zoom: 6 },
  CN: { lat: 35.9, lon: 104.2, zoom: 3 },
  DE: { lat: 51.2, lon: 10.4, zoom: 5 },
  DK: { lat: 56.0, lon: 10.0, zoom: 6 },
  EG: { lat: 26.8, lon: 30.8, zoom: 5 },
  ES: { lat: 40.4, lon: -3.7, zoom: 5 },
  ET: { lat: 9.1, lon: 40.5, zoom: 5 },
  FI: { lat: 64.5, lon: 26.0, zoom: 4 },
  FR: { lat: 46.6, lon: 2.2, zoom: 5 },
  GB: { lat: 54.0, lon: -2.5, zoom: 5 },
  GH: { lat: 7.9, lon: -1.0, zoom: 6 },
  ID: { lat: -2.5, lon: 118.0, zoom: 4 },
  IE: { lat: 53.4, lon: -8.2, zoom: 6 },
  IN: { lat: 22.0, lon: 79.0, zoom: 4 },
  IT: { lat: 42.5, lon: 12.6, zoom: 5 },
  JP: { lat: 36.2, lon: 138.3, zoom: 5 },
  KE: { lat: 0.0, lon: 37.9, zoom: 6 },
  KR: { lat: 36.5, lon: 127.8, zoom: 6 },
  MX: { lat: 23.6, lon: -102.6, zoom: 4 },
  MY: { lat: 4.2, lon: 102.0, zoom: 5 },
  NG: { lat: 9.082, lon: 8.6753, zoom: 5 },
  NL: { lat: 52.2, lon: 5.3, zoom: 7 },
  NO: { lat: 64.5, lon: 12.0, zoom: 4 },
  NZ: { lat: -41.0, lon: 174.0, zoom: 5 },
  PH: { lat: 12.9, lon: 121.8, zoom: 5 },
  PK: { lat: 30.4, lon: 69.3, zoom: 5 },
  PL: { lat: 52.0, lon: 19.1, zoom: 5 },
  PT: { lat: 39.6, lon: -8.0, zoom: 6 },
  SA: { lat: 23.9, lon: 45.1, zoom: 5 },
  SE: { lat: 62.0, lon: 15.0, zoom: 4 },
  SG: { lat: 1.35, lon: 103.82, zoom: 10 },
  TH: { lat: 15.9, lon: 101.0, zoom: 5 },
  TR: { lat: 39.0, lon: 35.2, zoom: 5 },
  TZ: { lat: -6.4, lon: 34.9, zoom: 5 },
  US: { lat: 39.8, lon: -98.6, zoom: 3 },
  ZA: { lat: -29.0, lon: 24.7, zoom: 5 },
};

/** The opening view for a market; unknown or missing markets get the world. */
export function mapViewForMarket(
  code: string | null | undefined,
): MarketMapView {
  if (!code) return WORLD_MAP_VIEW;
  return MARKET_MAP_VIEWS[code.toUpperCase()] ?? WORLD_MAP_VIEW;
}
