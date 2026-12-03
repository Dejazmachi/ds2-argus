// The Argus agent loop: the model picks tools, we run them against DS2 data, repeat until it answers.
// With no ANTHROPIC_API_KEY it runs a fixed mock path over the same tools, so the screen always works.
import Anthropic from "@anthropic-ai/sdk";
import { connectorMode } from "@/lib/ds2/connector";
import type { DataCall } from "@/lib/ds2/types";
import { runTool, tools } from "./tools";

export const LANGUAGES = { en: "English", el: "Greek", sl: "Slovenian", ro: "Romanian" } as const;
export type Lang = keyof typeof LANGUAGES;
export type View = "farmer" | "scientist";

const VIEWS: Record<View, string> = {
  farmer: `The person is a farmer on a phone in the field. Keep it very simple:
- First line: the action in a few words ("Yes, water field DG10.1 today." / "No need to water." / "Check the sensor first.").
- Then at most 3 short sentences in everyday words. No percentages, no tables, no column names, no units they wouldn't use. Say "very dry", "a bit dry", "fine", "wet" instead of numbers. If one number really helps, give just one, in words a farmer uses.
- If you can't tell, say what to do instead (for example "feel the soil by hand").`,
  scientist: `The person is an agronomist or data scientist exploring the data. Be precise:
- First line: the direct answer.
- Then the evidence with exact numbers, units, dates and dataset ids. Use a short Markdown table when you compare fields or years.
- Say how you computed things, how many readings you used, and the caveats (shared sensors, off-scale readings, small samples).`,
};

export type AgentResult = {
  answer: string;
  calls: DataCall[];
  model: string;
  mode: "live-model" | "mock-model";
};

const MAX_TURNS = 8;

function systemPrompt(lang: Lang, view: View, area?: string) {
  return `You are Argus, an agent that reads real DS2 pilot data from Greek farms (live soil and weather sensors, irrigation seasons and crop yields per field, 2020 to 2025) through the DS2 Connector and explains it to a farmer or agronomist.

Today is ${new Date().toISOString().slice(0, 10)}.

How to answer:
- Use the tools to read the data. Never invent a number. Start with list_datasets to learn the dataset ids and field names.
- Farmers know their fields by crop and place, not only by code. When you name a field, say its crop and area if the data has them (for example "your apple field DG10.1 near Larisa"; the irrigation data has normalizedCrop per field).
- Field descriptions in list_datasets explain each column (for example WATERMARK is soil dryness: higher is drier). Name farm fields by their "field" name and "region" when the data has them.
- The same field (for example "O1.2") appears in the sensor, irrigation and yield data, so you can join them by "field" and "year". To judge whether water paid off, compare water_met_pct or irrigation_mm with yieldKgPerStremma for the same field over the years, or across fields with the same crop. Irrigation is one row per field and year: irrigation_mm is the water given, water_met_pct compares useful rain plus irrigation with the crop's need (about 100% is right).
- Some pilot data is historical. When the newest reading is older than today, treat its time as "now", and say which date the answer is about.
- First line: the direct answer to the question, in a few words (for example "No, don't water field 2 tomorrow.").
- Then 2 to 4 short sentences: why, with the actual readings, their time, and the dataset they came from, and what's normal for comparison.
- If the data is missing, stale, or can't answer the question, say "I can't tell" and explain why. Run quality_check when a reading looks odd.
- For any "should I water" question, also call rain_forecast for the field's region, and say if rain is coming (for example "Rain is due Friday, about 8 mm, so you can wait"). Say the forecast is from Open-Meteo.
- Prefer summarise or compare over get_data for trends: they also draw the chart the user sees.
- Plain words, no jargon. Reply in ${LANGUAGES[lang]}.

Who is asking:
${VIEWS[view]}${area ? `\nTheir area is ${area}. When they say "my fields", mean the fields with region ${area}.` : ""}`;
}

export async function runAgent(question: string, lang: Lang = "en", view: View = "farmer", area?: string): Promise<AgentResult> {
  const calls: DataCall[] = [];
  if (!process.env.ANTHROPIC_API_KEY) return mockAgent(question, calls);

  const client = new Anthropic();
  const model = process.env.AI_MODEL || "claude-opus-5-5";
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: question }];

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const response = await client.beta.messages.create({
      model,
      max_tokens: 16000,
      system: systemPrompt(lang, view, area),
      tools,
      messages,
      output_config: { effort: "low" },
      // If the main model declines, the API retries on a fallback model in the same call.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });

    if (response.stop_reason === "refusal") {
      return { answer: "I can't answer that one. Try asking about the pilot data.", calls, model, mode: "live-model" };
    }

    // Keep every block (thinking included) so the next turn sees the full history.
    messages.push({ role: "assistant", content: response.content });

    const toolUses = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
    if (response.stop_reason !== "tool_use" || toolUses.length === 0) {
      const text = response.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
        .map((b) => b.text)
        .join("\n")
        .trim();
      return { answer: text || "I couldn't form an answer.", calls, model: response.model, mode: "live-model" };
    }

    const results = await Promise.all(
      toolUses.map(async (use): Promise<Anthropic.Beta.BetaToolResultBlockParam> => {
        try {
          const out = await runTool(use.name, use.input as never, calls);
          return { type: "tool_result", tool_use_id: use.id, content: JSON.stringify(out) };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return { type: "tool_result", tool_use_id: use.id, content: msg, is_error: true };
        }
      }),
    );
    messages.push({ role: "user", content: results });
  }

  return { answer: "I ran out of steps before finishing. Try a narrower question.", calls, model, mode: "live-model" };
}

// No key: read the same data the farmer question needs, and say plainly that the model is mocked.
async function mockAgent(question: string, calls: DataCall[]): Promise<AgentResult> {
  const datasets = (await runTool("list_datasets", {}, calls)) as { id: string; name: string }[];
  if (connectorMode() === "connector" || !datasets.some((d) => d.id === "gr-soil")) {
    return {
      answer:
        `Sample answer (no model key set, so this reply is not written by the model).\n` +
        `Argus can read ${datasets.length} datasets: ${datasets.map((d) => d.name).join(", ")}. ` +
        `Add ANTHROPIC_API_KEY to .env.local to get a real answer to: "${question}"`,
      calls,
      model: "mock",
      mode: "mock-model",
    };
  }
  const soil = (await runTool("summarise", { dataset: "gr-soil", column: "soil_moisture", where: { field_id: "2" } }, calls)) as {
    latest?: number;
  };
  const rain = (await runTool("get_data", { dataset: "gr-weather", where: { forecast: 1 } }, calls)) as { rain?: number }[];
  const rainSoon = rain.reduce((a, r) => a + Number(r.rain ?? 0), 0);
  return {
    answer:
      `Sample answer (no model key set, so this reply is not written by the model).\n` +
      `Field 2 soil moisture is ${soil.latest}%, above the 25% tomatoes need, and ${rainSoon} mm of rain is forecast in the next 2 days. ` +
      `Add ANTHROPIC_API_KEY to .env.local to get a real answer to: "${question}"`,
    calls,
    model: "mock",
    mode: "mock-model",
  };
}
