"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/input";
import { Loading } from "@/components/loading";
import { SeriesChart } from "@/components/series-chart";
import type { DataCall } from "@/lib/ds2/types";
import { AlertsFeed } from "./alerts-feed";

const LANGS = [
  { code: "en", label: "English" },
  { code: "el", label: "Ελληνικά" },
  { code: "sl", label: "Slovenščina" },
  { code: "ro", label: "Română" },
];

type Result = { answer: string; calls: DataCall[]; model: string; mode: string; source: string };

export function AskPanel({ examples, source }: { examples: string[]; source: "connector" | "sample" }) {
  const [question, setQuestion] = useState(examples[0] ?? "");
  const [lang, setLang] = useState("en");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<Result>();

  async function ask(q = question) {
    if (!q.trim() || busy) return;
    setQuestion(q);
    setBusy(true);
    setError(undefined);
    setResult(undefined);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: q, lang }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
      setResult(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const [headline, ...rest] = (result?.answer ?? "").split("\n");
  const charted = [...(result?.calls ?? [])].reverse().find((c) => c.series?.some((s) => s.points.length > 1));
  const chartTitle = charted
    ? charted.chartTitle ?? `${String(charted.params.column ?? "").replace(/_/g, " ")}, daily average (${charted.dataset})`
    : undefined;

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-4">
        <Card>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="mb-0">Ask Argus</CardTitle>
            <div className="flex items-center gap-2">
              <Badge>{source === "connector" ? "Live: DS2 Connector" : "Sample data"}</Badge>
              <select
                aria-label="Answer language"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="rounded-lg border border-border bg-card px-2 py-1 text-sm"
              >
                {LANGS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Textarea
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask();
              }
            }}
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button onClick={() => ask()} disabled={busy || !question.trim()}>
              Ask
            </Button>
            {examples.map((ex) => (
              <button
                key={ex}
                onClick={() => ask(ex)}
                disabled={busy}
                className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:bg-muted disabled:opacity-50"
              >
                {ex}
              </button>
            ))}
          </div>
        </Card>

        {busy && (
          <Card>
            <Loading label="Reading the pilot data..." />
          </Card>
        )}

        {error && (
          <Card className="border-red-400">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            <Button variant="outline" className="mt-3" onClick={() => ask()}>
              Try again
            </Button>
          </Card>
        )}

        {result && (
          <Card>
            <p className="text-xl font-semibold">{headline}</p>
            {rest.join("\n").trim() && (
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{rest.join("\n").trim()}</p>
            )}
            {charted?.series && <SeriesChart series={charted.series} unit={charted.series[0]?.unit} title={chartTitle} />}
            <p className="mt-4 text-xs text-muted-foreground">
              Answered by {result.model} from {result.calls.length} data calls ({result.source === "connector" ? "live Connector" : "sample data"}).
            </p>
          </Card>
        )}

        <AlertsFeed onAsk={(q) => ask(q)} disabled={busy} />
      </div>

      <Card className="h-fit">
        <CardTitle>Data used</CardTitle>
        {!result && !busy && <p className="text-sm text-muted-foreground">Ask a question to see every data call Argus makes.</p>}
        {busy && <Loading label="Waiting for data calls..." />}
        <ol className="space-y-3">
          {result?.calls.map((c, i) => (
            <li key={i} className="rounded-lg border border-border p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-medium">
                  {c.tool}
                  {c.dataset ? ` · ${c.dataset}` : ""}
                </span>
                <span className="text-muted-foreground">{c.ms} ms</span>
              </div>
              <p className="mt-1 text-muted-foreground">
                {c.error ? `Failed: ${c.error}` : `${c.rows} rows from ${c.source === "connector" ? "the Connector" : "sample data"}`}
              </p>
              {c.preview.length > 0 && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-muted-foreground">Show readings</summary>
                  <pre className="mt-2 max-h-48 overflow-auto rounded bg-muted p-2">{JSON.stringify(c.preview, null, 2)}</pre>
                </details>
              )}
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
