// Checks which query parameters a DS2 data offer accepts. Prints no tokens.
// Run: node --env-file=.env.local scripts/probe-ds2.mjs gr-soil
const id = process.argv[2] ?? (process.env.DS2_DATASETS ?? "").split(",")[0];
const key = (k) => process.env[`DS2_${id.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_${k}`];
const url = key("URL");
const token = key("TOKEN");
if (!url) {
  console.error(`No URL for "${id}". Set DS2_${id.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_URL in .env.local`);
  process.exit(1);
}

async function get(params) {
  const u = new URL(url);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  const t0 = Date.now();
  try {
    const res = await fetch(u, { headers: token ? { Authorization: token } : {}, signal: AbortSignal.timeout(30_000) });
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { body = undefined; }
    const meta = body?.meta ?? body ?? {};
    const rows = Array.isArray(body) ? body : body?.data ?? body?.items ?? [];
    const times = rows.map((r) => r.timestamp ?? r.time).filter(Boolean).sort();
    return {
      status: res.status,
      ms: Date.now() - t0,
      rows: rows.length,
      total: meta.total,
      start: meta.start,
      end: meta.end,
      prefecture: meta.prefecture?.slug ?? meta.prefecture ?? null,
      firstTime: times[0],
      lastTime: times[times.length - 1],
      error: res.ok ? undefined : text.slice(0, 200),
    };
  } catch (err) {
    return { error: String(err) };
  }
}

const now = new Date();
const dayAgo = new Date(now.getTime() - 24 * 3600e3);
const base = await get({});
console.log("no params        ", base);
const tests = [
  ["limit=5          ", { limit: 5 }],
  ["newest (offset)  ", { limit: 5, offset: Math.max(0, (base.total ?? 5) - 5) }],
  ["start/end 24h    ", { limit: 5, start: dayAgo.toISOString(), end: now.toISOString() }],
  ["fromTime/toTime  ", { limit: 5, fromTime: dayAgo.toISOString(), toTime: now.toISOString() }],
  ["prefecture       ", { limit: 5, prefecture: "n-larisas" }],
  ["page/pageSize    ", { page: 2, pageSize: 5 }],
];
for (const [name, params] of tests) console.log(name, await get(params));
