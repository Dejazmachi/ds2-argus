import Link from "next/link";
import { product } from "@/lib/config";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// Landing page = pitch slide 1 and the Devpost cover. All copy comes from lib/config.ts.
export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-16">
      <section className="max-w-3xl">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{product.oneLiner}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{product.tagline}</p>
        <div className="mt-8 flex gap-3">
          <Link href="/demo">
            <Button>Try the demo</Button>
          </Link>
        </div>
      </section>

      <section className="mt-16 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardTitle>Who it&apos;s for</CardTitle>
          <p className="text-sm text-muted-foreground">{product.persona}</p>
        </Card>
        <Card>
          <CardTitle>The pain</CardTitle>
          <p className="text-sm text-muted-foreground">{product.pain}</p>
        </Card>
        <Card>
          <CardTitle>Before → after</CardTitle>
          <p className="text-2xl font-semibold">
            {product.before.value} <span className="text-muted-foreground">→</span> {product.after.value}
          </p>
        </Card>
      </section>

      <section className="mt-10 flex flex-wrap gap-2">
        {product.sponsorTech.map((t) => (
          <Badge key={t}>Built with {t}</Badge>
        ))}
      </section>
    </main>
  );
}
