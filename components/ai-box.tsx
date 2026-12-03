"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Loading } from "@/components/loading";

// Streams a reply from /api/ai. Swap the system prompt for the product's real job.
export function AiBox({ system, placeholder = "Ask something..." }: { system?: string; placeholder?: string }) {
  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setReply("");
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt, system }),
      });
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        setReply((r) => r + decoder.decode(value, { stream: true }));
      }
    } catch {
      setReply("Something went wrong. Check the console and the API key.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <Textarea rows={3} value={prompt} placeholder={placeholder} onChange={(e) => setPrompt(e.target.value)} />
      <Button onClick={run} disabled={busy}>
        {busy ? "Working..." : "Run"}
      </Button>
      {busy && !reply && <Loading />}
      {reply && <p className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{reply}</p>}
    </div>
  );
}
