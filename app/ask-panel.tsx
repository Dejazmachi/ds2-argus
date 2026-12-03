"use client";

import { useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Calculator,
  CloudRain,
  Check,
  FlaskConical,
  GitCompare,
  Search,
  ShieldCheck,
  Sprout,
  TriangleAlert,
  Volume2,
  Square,
  Share2,
  Copy,
  Download,
  MessageCircle,
} from "lucide-react";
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

/** What a dataset is, in a farmer's words. */
function dataNoun(dataset?: string) {
  const d = (dataset ?? "").toLowerCase();
  if (/irrig/.test(d)) return "watering records";
  if (/yield|harvest|crop/.test(d)) return "harvest records";
  if (/soil|sensor|weather/.test(d)) return "soil and weather sensors";
  return "farm data";
}

/** One friendly line per step Argus took, for the farmer view. */
function farmerStep(c: DataCall) {
  const noun = dataNoun(c.dataset);
  const n = c.rows.toLocaleString();
  switch (c.tool) {
    case "rain_forecast":
      return {
        Icon: CloudRain,
        title: `Checked the rain forecast${c.params.region ? ` for ${String(c.params.region)}` : ""}`,
        detail: "Next 3 days, from Open-Meteo",
      };
    case "list_datasets":
      return {
        Icon: Search,
        title: "Looked at what farm data there is",
        detail: "Soil sensors, watering and harvests",
      };
    case "get_data":
      return {
        Icon: Search,
        title: `Read your ${noun}`,
        detail: `${n} readings`,
      };
    case "summarise":
      return {
        Icon: Calculator,
        title: `Worked out the averages from your ${noun}`,
        detail: `From ${n} readings`,
      };
    case "quality_check":
      return {
        Icon: ShieldCheck,
        title: `Checked your ${noun} for faulty readings`,
        detail: `Looked at ${n} readings`,
      };
    case "compare":
      return {
        Icon: GitCompare,
        title: "Compared two sets of records",
        detail: `${n} readings side by side`,
      };
    default:
      return {
        Icon: Search,
        title: `Looked at your ${noun}`,
        detail: `${n} readings`,
      };
  }
}

type Result = {
  answer: string;
  calls: DataCall[];
  model: string;
  mode: string;
  source: string;
};

const VOICE_LANG: Record<string, string> = {
  en: "en-GB",
  el: "el-GR",
  sl: "sl-SI",
  ro: "ro-RO",
};

/** Reads the answer aloud with the browser's own voice, for farmers out in the field. */
function SpeakButton({ text, lang }: { text: string; lang: string }) {
  const [speaking, setSpeaking] = useState(false);
  if (typeof window === "undefined" || !("speechSynthesis" in window))
    return null;
  function toggle() {
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    const plain = text
      .replace(/\|/g, " ")
      .replace(/[*_#`>-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const u = new SpeechSynthesisUtterance(plain);
    u.lang = VOICE_LANG[lang] ?? "en-GB";
    const voice = synth
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith(u.lang.slice(0, 2)));
    if (voice) u.voice = voice;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    synth.cancel();
    synth.speak(u);
    setSpeaking(true);
  }
  return (
    <button
      onClick={toggle}
      className="flex shrink-0 items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm hover:bg-muted"
      aria-label={speaking ? "Stop reading" : "Read the answer aloud"}
    >
      {speaking ? (
        <Square className="h-4 w-4" aria-hidden />
      ) : (
        <Volume2 className="h-4 w-4" aria-hidden />
      )}
      {speaking ? "Stop" : "Listen"}
    </button>
  );
}

function plainText(md: string) {
  return md
    .replace(/\*\*/g, "")
    .replace(/^#+\s*/gm, "")
    .replace(/\|/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
}

/** Share the answer with a co-op, agronomist or family member. The farmer picks who gets it; nothing is sent by Argus itself. */
function ShareButton({
  question,
  answer,
}: {
  question: string;
  answer: string;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const when = new Date().toLocaleString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  const text = `Argus farm report, ${when}\n\nQuestion: ${question}\n\n${plainText(answer)}\n\nFrom live DS2 soil sensors and the Open-Meteo forecast.`;
  const flash = (m: string) => {
    setNote(m);
    setTimeout(() => setNote(""), 2500);
  };
  async function native() {
    try {
      await navigator.share({ title: "Argus farm report", text });
      setOpen(false);
    } catch {
      /* the farmer closed the share sheet */
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      flash("Copied. Paste it anywhere.");
    } catch {
      flash("Couldn't copy. Try Download instead.");
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `argus-report-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    flash("Saved to your downloads.");
  }
  const item =
    "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted";
  return (
    <div className="relative shrink-0">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm hover:bg-muted"
      >
        <Share2 className="h-4 w-4" aria-hidden /> Share
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-64 rounded-xl border border-border bg-card p-1.5 shadow-lg">
          {typeof navigator !== "undefined" && "share" in navigator && (
            <button className={item} onClick={native}>
              <Share2 className="h-4 w-4" aria-hidden /> Share with an app…
            </button>
          )}
          <a
            className={item}
            href={`https://wa.me/?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle className="h-4 w-4" aria-hidden /> Send on WhatsApp
          </a>
          <button className={item} onClick={copy}>
            <Copy className="h-4 w-4" aria-hidden /> Copy the text
          </button>
          <button className={item} onClick={download}>
            <Download className="h-4 w-4" aria-hidden /> Download as a file
          </button>
          <p className="px-3 pt-1.5 pb-1 text-xs text-muted-foreground">
            {note ||
              "You choose who gets it. Argus never sends your data on its own."}
          </p>
        </div>
      )}
    </div>
  );
}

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
        placeholder={
          view === "farmer"
            ? "Ask anything, like: Should I water my field today?"
            : undefined
        }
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
          {view === "farmer" ? "Ask Argus" : "Ask"}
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
          <p className="text-sm text-red-600 dark:text-red-400">
            {view === "farmer"
              ? "Argus couldn't get an answer just now. Please try again in a moment."
              : error}
          </p>
          <Button variant="outline" className="mt-3" onClick={() => ask()}>
            Try again
          </Button>
        </Card>
      )}
      {result && (
        <Card>
          <div className="flex items-start justify-between gap-3">
            <p
              className={
                view === "farmer"
                  ? "text-2xl font-semibold"
                  : "text-xl font-semibold"
              }
            >
              {headline.replace(/\*\*/g, "")}
            </p>
            <div className="flex shrink-0 gap-2">
              <SpeakButton text={result.answer} lang={lang} />
              <ShareButton question={question} answer={result.answer} />
            </div>
          </div>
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
                {area ? `Your ${area} fields today` : "Your fields today"}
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

      {view === "farmer" && <div id="argus-board" />}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          {/* The agent comes first in both views; the live feed sits under the answer. */}
          {askCard}
          {answer}
          {feed}
        </div>

        <Card className="h-fit">
          <CardTitle>
            {view === "farmer" ? "How Argus knows" : "Data used"}
          </CardTitle>
          {!result && !busy && (
            <p className="text-sm text-muted-foreground">
              {view === "farmer"
                ? "Ask Argus a question and you'll see here what it looked at to answer you."
                : "Ask a question to see every data call Argus makes."}
            </p>
          )}
          {busy && (
            <Loading
              label={
                view === "farmer"
                  ? "Looking at your fields..."
                  : "Waiting for data calls..."
              }
            />
          )}
          {view === "farmer" && result && (
            <>
              <p className="mb-3 text-sm text-muted-foreground">
                To answer you, Argus took {result.calls.length}{" "}
                {result.calls.length === 1 ? "step" : "steps"}:
              </p>
              <ol className="space-y-3">
                {result.calls.map((c, i) => {
                  const s = farmerStep(c);
                  return (
                    <li key={i} className="flex gap-3">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          c.error
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        }`}
                        aria-hidden
                      >
                        {c.error ? (
                          <TriangleAlert className="h-4 w-4" />
                        ) : (
                          <s.Icon className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{s.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {c.error
                            ? "Couldn't reach this data, so Argus answered without it."
                            : s.detail}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
                From the live sensors on your farms and the public weather
                forecast. Switch to Scientist to see the raw numbers.
              </p>
            </>
          )}
          <ol className={view === "farmer" ? "hidden" : "space-y-3"}>
            {result?.calls.map((c, i) => (
              <li
                key={i}
                className="rounded-lg border border-border p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  {view === "farmer" ? (
                    <span className="font-medium">
                      {c.tool}
                      {c.dataset ? ` · ${c.dataset}` : ""}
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
                    : `${c.rows} rows from ${c.source === "connector" ? "the Connector" : c.source === "open-meteo" ? "Open-Meteo (public weather)" : "sample data"}`}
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
