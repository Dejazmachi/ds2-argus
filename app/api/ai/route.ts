// One streaming LLM endpoint for any provider. POST { prompt, system? } -> text stream.
// Provider is chosen by AI_PROVIDER; with no key it falls back to a mock reply,
// so the demo path never breaks.
import { mockAiReply } from "@/lib/fixtures";

export const runtime = "edge";

type Msg = { role: "user" | "assistant"; content: string };

const OPENAI_COMPATIBLE: Record<string, { base: string; key?: string; model: string }> = {
  openai: { base: "https://api.openai.com/v1", key: process.env.OPENAI_API_KEY, model: "gpt-4o-mini" },
  groq: { base: "https://api.groq.com/openai/v1", key: process.env.GROQ_API_KEY, model: "llama-3.3-70b-versatile" },
  gemini: {
    base: "https://generativelanguage.googleapis.com/v1beta/openai",
    key: process.env.GEMINI_API_KEY,
    model: "gemini-2.5-flash",
  },
};

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    prompt?: string;
    messages?: Msg[];
    system?: string;
  };
  const messages: Msg[] = body.messages ?? [{ role: "user", content: body.prompt ?? "" }];
  const system = body.system ?? "You are a helpful assistant. Be concise.";
  const provider = (process.env.AI_PROVIDER ?? "mock").toLowerCase();

  try {
    if (provider === "anthropic" && process.env.ANTHROPIC_API_KEY) {
      return await anthropic(messages, system);
    }
    const cfg = OPENAI_COMPATIBLE[provider];
    if (cfg?.key) return await openaiCompatible(cfg, messages, system);
  } catch (err) {
    console.error("[ai] provider failed, using mock:", err);
  }
  return textStream(mockWords(mockAiReply));
}

async function anthropic(messages: Msg[], system: string) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.AI_MODEL || "claude-sonnet-5-5",
      max_tokens: 1024,
      system,
      messages,
      stream: true,
    }),
  });
  if (!res.ok || !res.body) throw new Error(`anthropic ${res.status}: ${await res.text()}`);
  return textStream(sse(res.body, (j) => (j.type === "content_block_delta" ? j.delta?.text : undefined)));
}

async function openaiCompatible(cfg: { base: string; key?: string; model: string }, messages: Msg[], system: string) {
  const res = await fetch(`${cfg.base}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${cfg.key}` },
    body: JSON.stringify({
      model: process.env.AI_MODEL || cfg.model,
      messages: [{ role: "system", content: system }, ...messages],
      stream: true,
    }),
  });
  if (!res.ok || !res.body) throw new Error(`${cfg.base} ${res.status}: ${await res.text()}`);
  return textStream(sse(res.body, (j) => j.choices?.[0]?.delta?.content));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function* sse(body: ReadableStream<Uint8Array>, pick: (json: any) => string | undefined) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const data = line.startsWith("data:") ? line.slice(5).trim() : "";
      if (!data || data === "[DONE]") continue;
      try {
        const text = pick(JSON.parse(data));
        if (text) yield text;
      } catch {
        /* ignore keep-alive or partial lines */
      }
    }
  }
}

async function* mockWords(text: string) {
  for (const word of text.split(" ")) {
    await new Promise((r) => setTimeout(r, 30));
    yield word + " ";
  }
}

function textStream(chunks: AsyncIterable<string>) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      for await (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
