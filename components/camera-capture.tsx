"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";

// Live camera preview and snapshot as a data URL. Needs https or localhost.
export function CameraCapture({ onCapture }: { onCapture: (dataUrl: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [error, setError] = useState<string>();

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (video.current) video.current.srcObject = stream;
      setOn(true);
    } catch {
      setError("Camera not available. Use the file upload as a fallback.");
    }
  }

  function snap() {
    const v = video.current;
    if (!v) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0);
    onCapture(canvas.toDataURL("image/jpeg", 0.8));
  }

  return (
    <div className="space-y-3">
      <video ref={video} autoPlay playsInline muted className="w-full rounded-xl bg-muted" />
      <div className="flex gap-2">
        {!on ? <Button onClick={start}>Start camera</Button> : <Button onClick={snap}>Take photo</Button>}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
