import { product } from "@/lib/config";
import { connectorMode } from "@/lib/ds2/connector";
import { AskPanel } from "./ask-panel";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{product.oneLiner}</h1>
      <p className="mt-3 text-muted-foreground">{product.tagline}</p>
      <AskPanel examples={product.examples} source={connectorMode()} />
    </main>
  );
}
