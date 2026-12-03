// POST { question, lang, view } -> { answer, calls, model, mode, source }
import { NextResponse } from "next/server";
import { LANGUAGES, runAgent, type Lang, type View } from "@/lib/agent/run";
import { connectorMode } from "@/lib/ds2/connector";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { question?: string; lang?: string; view?: string; area?: string };
  const question = body.question?.trim();
  if (!question) return NextResponse.json({ error: "Please type a question." }, { status: 400 });
  const lang = (body.lang && body.lang in LANGUAGES ? body.lang : "en") as Lang;
  const view: View = body.view === "scientist" ? "scientist" : "farmer";

  try {
    const result = await runAgent(question, lang, view, body.area?.slice(0, 60));
    return NextResponse.json({ ...result, source: connectorMode() });
  } catch (err) {
    console.error("[ask] failed:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: `Argus couldn't finish: ${message}` }, { status: 500 });
  }
}
