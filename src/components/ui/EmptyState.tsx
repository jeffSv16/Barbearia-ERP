export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--surface-2)] px-6 py-14 text-center">
      <p className="text-sm font-medium text-[var(--text)]">{title}</p>
      <p className="mt-1 max-w-md text-sm text-[var(--text-muted)]">{description}</p>
    </div>
  );
}
