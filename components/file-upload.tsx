"use client";

import { useState } from "react";

// Drag-and-drop or click to upload. Hands the File to onFile; reads text files for you.
export function FileUpload({ onFile, accept }: { onFile: (file: File, text?: string) => void; accept?: string }) {
  const [over, setOver] = useState(false);
  const [name, setName] = useState<string>();

  async function handle(file?: File) {
    if (!file) return;
    setName(file.name);
    const text = file.type.startsWith("text") || file.name.endsWith(".csv") ? await file.text() : undefined;
    onFile(file, text);
  }

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        handle(e.dataTransfer.files[0]);
      }}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-sm transition ${
        over ? "border-primary bg-primary/5" : "border-border"
      }`}
    >
      <input type="file" className="hidden" accept={accept} onChange={(e) => handle(e.target.files?.[0])} />
      {name ? `Loaded ${name}` : "Drop a file here, or click to choose"}
    </label>
  );
}
