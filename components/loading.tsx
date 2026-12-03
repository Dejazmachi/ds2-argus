// Every slow call (LLM, sponsor API) shows this, so the demo never looks frozen.
export function Loading({ label = "Thinking..." }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-muted-foreground" role="status">
      <span className="relative flex h-3 w-3">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
        <span className="relative inline-flex h-3 w-3 rounded-full bg-primary" />
      </span>
      {label}
    </div>
  );
}
