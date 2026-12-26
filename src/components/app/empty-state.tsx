import type { LucideIcon } from 'lucide-react';

export function EmptyState({
  icone: Icone,
  titulo,
  children,
}: {
  icone: LucideIcon;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card flex flex-col items-center border border-dashed px-6 py-14 text-center">
      <span className="bg-muted text-muted-foreground rounded-control mb-4 grid size-10 place-items-center border">
        <Icone className="size-5" aria-hidden />
      </span>
      <h2 className="text-sm font-semibold">{titulo}</h2>
      <div className="text-muted-foreground mt-1.5 max-w-md text-sm text-pretty">{children}</div>
    </section>
  );
}
