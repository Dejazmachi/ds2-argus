export const dynamic = "force-dynamic";

import { listItems } from "@/lib/data";
import { DemoClient } from "./demo-client";

// The demo path lives here. Server side loads data (Supabase or fixtures).
export default async function DemoPage() {
  const items = await listItems();
  return <DemoClient items={items} />;
}
