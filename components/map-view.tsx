"use client";

import dynamic from "next/dynamic";

// Free OpenStreetMap tiles, no API key. Loaded client-side only (Leaflet needs window).
export type Pin = { lat: number; lng: number; label?: string; color?: string; radius?: number; id?: string; selected?: boolean;
  /** Short name always shown beside the pin. */
  name?: string };
export const MapView = dynamic(() => import("./map-inner").then((m) => m.MapInner), {
  ssr: false,
  loading: () => <div className="h-80 w-full animate-pulse rounded-xl bg-muted" />,
});
