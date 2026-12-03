"use client";

import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from "react-leaflet";
import type { Pin } from "./map-view";

export function MapInner({
  pins,
  zoom = 13,
  center: fixed,
  className = "h-80",
  onSelect,
}: {
  pins: Pin[];
  zoom?: number;
  center?: [number, number];
  className?: string;
  onSelect?: (id: string) => void;
}) {
  const center: [number, number] = fixed ?? (pins.length ? [pins[0].lat, pins[0].lng] : [0, 0]);
  return (
    <MapContainer center={center} zoom={zoom} className={`${className} w-full rounded-xl`} scrollWheelZoom={false}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {pins.map((p, i) => (
        <CircleMarker
          key={i}
          center={[p.lat, p.lng]}
          radius={p.radius ?? 9}
          pathOptions={{
            color: p.selected ? "#111827" : (p.color ?? "#4f46e5"),
            weight: p.selected ? 3 : 2,
            fillColor: p.color ?? "#4f46e5",
            fillOpacity: p.selected ? 0.85 : 0.55,
          }}
          eventHandlers={onSelect && p.id ? { click: () => onSelect(p.id!) } : undefined}
        >
          {p.label && (onSelect ? <Tooltip>{p.label}</Tooltip> : <Popup>{p.label}</Popup>)}
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
