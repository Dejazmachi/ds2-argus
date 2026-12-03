"use client";

import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import type { Pin } from "./map-view";

export function MapInner({ pins, zoom = 13 }: { pins: Pin[]; zoom?: number }) {
  const center: [number, number] = pins.length ? [pins[0].lat, pins[0].lng] : [0, 0];
  return (
    <MapContainer center={center} zoom={zoom} className="h-80 w-full rounded-xl" scrollWheelZoom={false}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {pins.map((p, i) => (
        <CircleMarker key={i} center={[p.lat, p.lng]} radius={9} pathOptions={{ color: "#4f46e5" }}>
          {p.label && <Popup>{p.label}</Popup>}
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
