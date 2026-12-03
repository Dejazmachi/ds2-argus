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
  fit,
}: {
  pins: Pin[];
  zoom?: number;
  center?: [number, number];
  className?: string;
  onSelect?: (id: string) => void;
  /** Zoom to show every pin instead of the fixed centre and zoom. */
  fit?: boolean;
}) {
  const center: [number, number] = fixed ?? (pins.length ? [pins[0].lat, pins[0].lng] : [0, 0]);
  return (
    <MapContainer
      {...(fit && pins.length > 1
        ? { bounds: pins.map((p) => [p.lat, p.lng] as [number, number]), boundsOptions: { padding: [40, 40] as [number, number] } }
        : { center, zoom })}
      className={`${className} w-full rounded-xl`} scrollWheelZoom={false}>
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
          {p.label && !p.name && (onSelect ? <Tooltip>{p.label}</Tooltip> : <Popup>{p.label}</Popup>)}
          {p.name && (
            <Tooltip permanent direction="right" offset={[(p.radius ?? 9) + 2, 0]} className="map-name">
              {p.name}
            </Tooltip>
          )}
        </CircleMarker>
      ))}
      {/* A small dot marks the exact point each circle stands for. */}
      {pins.map((p, i) => (
        <CircleMarker
          key={`dot${i}`}
          center={[p.lat, p.lng]}
          radius={2.5}
          interactive={false}
          pathOptions={{ color: "#111827", weight: 0, fillColor: "#111827", fillOpacity: 0.9 }}
        />
      ))}
    </MapContainer>
  );
}
