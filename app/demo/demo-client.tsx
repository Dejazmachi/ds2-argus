"use client";

import { useState } from "react";
import { Card, CardTitle } from "@/components/ui/card";
import { AiBox } from "@/components/ai-box";
import { FileUpload } from "@/components/file-upload";
import { CameraCapture } from "@/components/camera-capture";
import { MapView } from "@/components/map-view";
import { Chart } from "@/components/chart";
import type { Item } from "@/lib/fixtures";

// A shelf of working building blocks. Delete what the demo path doesn't use.
export function DemoClient({ items }: { items: Item[] }) {
  const [photo, setPhoto] = useState<string>();
  const [fileInfo, setFileInfo] = useState<string>();

  return (
    <main className="mx-auto grid max-w-5xl gap-6 px-4 py-10 md:grid-cols-2">
      <Card className="md:col-span-2">
        <CardTitle>AI</CardTitle>
        <AiBox placeholder="Describe the user's situation..." />
      </Card>

      <Card>
        <CardTitle>Map</CardTitle>
        <MapView pins={items.map((i) => ({ lat: i.lat, lng: i.lng, label: i.title }))} />
      </Card>

      <Card>
        <CardTitle>Chart</CardTitle>
        <Chart data={items.map((i) => ({ name: i.title.replace("Sample item ", ""), value: i.value }))} />
      </Card>

      <Card>
        <CardTitle>Upload</CardTitle>
        <FileUpload onFile={(f, text) => setFileInfo(`${f.name}, ${f.size} bytes${text ? `, ${text.length} chars` : ""}`)} />
        {fileInfo && <p className="mt-2 text-sm text-muted-foreground">{fileInfo}</p>}
      </Card>

      <Card>
        <CardTitle>Camera</CardTitle>
        <CameraCapture onCapture={setPhoto} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo && <img src={photo} alt="Captured" className="mt-3 rounded-lg" />}
      </Card>
    </main>
  );
}
