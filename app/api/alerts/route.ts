// GET -> { alerts, checked, failed, source }
import { NextResponse } from "next/server";
import { computeAlerts } from "@/lib/agent/alerts";
import { connectorMode } from "@/lib/ds2/connector";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ ...(await computeAlerts()), source: connectorMode() });
  } catch (err) {
    console.error("[alerts] failed:", err);
    return NextResponse.json({ error: "Couldn't check the data right now." }, { status: 500 });
  }
}
