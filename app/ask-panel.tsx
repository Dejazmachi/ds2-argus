"use client";

import { useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { FlaskConical, Sprout } from "lucide-react";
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

export type View = "farmer" | "scientist";

/** Plain names for each tool, for the farmer view. */
const STEP: Record<string, string> = {
  list_datasets: "Looked up the farm data",
  get_data: "Read the readings",
  summarise: "Summed up the readings",
  quality_check: "Checked the sensors",
  compare: "Compared two sets",
};

type Result = {
  answer: string;
  calls: DataCall[];
  model: string;
  mode: string;
  source: string;
};

export function AskPanel({
  examples,
  source,
  headings,
}: {
  examples: Record<View, string[]>;
  source: "connector" | "sample";
  headings: { title: string; subtitle: string };
}) {
  const [view, setView] = useState<View>("farmer");
  const [area, setArea] = useState("");
  const [areas, setAreas] = useState<string[]>([]);
  const answerRef = useRef<HTMLDivElement>(null);
  const [question, setQuestion] = useState(examples.farmer[0] ?? "");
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
    requestAnimationFrame(() =>
      answerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          question: q,
          lang,
          view,
          area: view === "farmer" ? area : undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok)
        throw new Error(body.error ?? `Request failed (${res.status})`);
      setResult(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const [headline, ...rest] = (result?.answer ?? "").split("\n");
  const charted = [...(result?.calls ?? [])]
    .reverse()
    .find((c) => c.series?.some((s) => s.points.length > 1));
  const chartTitle = charted
    ? (charted.chartTitle ??
      `${String(charted.params.column ?? "").replace(/_/g, " ")}, daily average (${charted.dataset})`)
    : undefined;

  const toggle = (
    <div
      className="inline-flex rounded-lg border border-border p-0.5"
      role="tablist"
      aria-label="View"
    >
      {(
        [
          ["farmer", "Farmer", Sprout, "Simple answers and actions"],
          [
            "scientist",
            "Scientist",
            FlaskConical,
            "Numbers, tables and method",
          ],
        ] as const
      ).map(([v, label, Icon, hint]) => (
        <button
          key={v}
          role="tab"
          aria-selected={view === v}
          title={hint}
          onClick={() => {
            setView(v);
            setResult(undefined);
            setQuestion(examples[v][0] ?? "");
          }}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm ${
            view === v
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Icon className="h-4 w-4" aria-hidden /> {label}
        </button>
      ))}
    </div>
  );

  const askCard = (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="mb-0">
          {view === "farmer"
            ? "Ask Argus about your fields"
            : "Explore the pilot data"}
        </CardTitle>
        <div className="flex items-center gap-2">
          {view === "scientist" && (
            <Badge>
              {source === "connector" ? "Live: DS2 Connector" : "Sample data"}
            </Badge>
          )}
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
        {examples[view].map((ex) => (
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
  );

  const answer = (
    <div ref={answerRef} className="scroll-mt-4 space-y-4">
      {busy && (
        <Card>
          <Loading
            label={
              view === "farmer"
                ? "Checking your fields..."
                : "Reading the pilot data..."
            }
          />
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
          <p
            className={
              view === "farmer"
                ? "text-2xl font-semibold"
                : "text-xl font-semibold"
            }
          >
            {headline.replace(/\*\*/g, "")}
          </p>
          {rest.join("\n").trim() && (
            <div
              className={`answer mt-3 leading-relaxed ${view === "farmer" ? "text-base" : "text-sm"}`}
            >
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {rest.join("\n").trim()}
              </ReactMarkdown>
            </div>
          )}
          {charted?.series && view === "scientist" && (
            <SeriesChart
              series={charted.series}
              unit={charted.series[0]?.unit}
              title={chartTitle}
            />
          )}
          <p className="mt-4 text-xs text-muted-foreground">
            {view === "farmer"
              ? `Based on ${result.calls.length} checks of the live farm data.`
              : `Answered by ${result.model} from ${result.calls.length} data calls (${result.source === "connector" ? "live Connector" : "sample data"}).`}
          </p>
        </Card>
      )}
    </div>
  );

  const feed = (
    <AlertsFeed
      onAsk={(q) => ask(q)}
      disabled={busy}
      view={view}
      area={area}
      onAreas={setAreas}
      onArea={setArea}
    />
  );

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {view === "farmer" ? (
            <>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Your fields today
              </h1>
              <p className="mt-2 text-muted-foreground">
                Argus checks your soil sensors every minute and tells you what
                to water, and when.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {headings.title}
              </h1>
              <p className="mt-2 text-muted-foreground">{headings.subtitle}</p>
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {view === "farmer" && areas.length > 0 && (
            <select
              aria-label="My area"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
            >
              <option value="">All areas</option>
              {areas.map((a) => (
                <option key={a} value={a}>
                  My area: {a}
                </option>
              ))}
            </select>
          )}
          {toggle}
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          {view === "farmer" ? (
            <>
              {feed}
              {askCard}
              {answer}
            </>
          ) : (
            <>
              {askCard}
              {answer}
              {feed}
            </>
          )}
        </div>

        <Card className="h-fit">
          <CardTitle>
            {view === "farmer" ? "How Argus knows" : "Data used"}
          </CardTitle>
          {!result && !busy && (
            <p className="text-sm text-muted-foreground">
              Ask a question to see every data call Argus makes.
            </p>
          )}
          {busy && <Loading label="Waiting for data calls..." />}
          <ol className="space-y-3">
            {result?.calls.map((c, i) => (
              <li
                key={i}
                className="rounded-lg border border-border p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  {view === "farmer" ? (
                    <span className="font-medium">
                      {STEP[c.tool] ?? c.tool}
                      {c.dataset ? `: ${c.dataset}` : ""}
                    </span>
                  ) : (
                    <span className="font-mono font-medium">
                      {c.tool}
                      {c.dataset ? ` · ${c.dataset}` : ""}
                    </span>
                  )}
                  {view === "scientist" && (
                    <span className="text-muted-foreground">{c.ms} ms</span>
                  )}
                </div>
                <p className="mt-1 text-muted-foreground">
                  {c.error
                    ? `Failed: ${c.error}`
                    : `${c.rows} rows from ${c.source === "connector" ? "the Connector" : "sample data"}`}
                </p>
                {c.preview.length > 0 && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-muted-foreground">
                      Show readings
                    </summary>
                    <pre className="mt-2 max-h-48 overflow-auto rounded bg-muted p-2">
                      {JSON.stringify(c.preview, null, 2)}
                    </pre>
                  </details>
                )}
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </>
  );
}
