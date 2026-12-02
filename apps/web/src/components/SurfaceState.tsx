import { useEffect, useState, type ReactNode } from 'react';
import { AlertCircle, Flower2 } from 'lucide-react';

export function SurfaceState({
  title,
  description,
  error = false,
  action,
}: {
  title: string;
  description?: string;
  error?: boolean;
  action?: ReactNode;
}) {
  const Icon = error ? AlertCircle : Flower2;
  return (
    <section
      role={error ? 'alert' : undefined}
      className="jardim-motion-reveal flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card p-8 text-center"
    >
      <span className="grid size-12 place-items-center rounded-2xl bg-muted">
        <Icon
          aria-hidden="true"
          className={'size-6 ' + (error ? 'text-destructive' : 'text-primary')}
        />
      </span>
      <h2 className="jardim-editorial text-xl">{title}</h2>
      {description && (
        <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">{description}</p>
      )}
      {action}
    </section>
  );
}

export function SurfaceLoading({
  label = 'Carregando…',
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className="space-y-3">
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="space-y-3 rounded-2xl border border-border bg-card p-4"
        >
          <div className="flex items-center gap-2">
            <span className="jardim-skeleton size-8 rounded-lg" />
            <span className="jardim-skeleton h-3 w-24 rounded" />
          </div>
          <div className="jardim-skeleton h-5 w-3/4 rounded" />
          {!compact && (
            <>
              <div className="jardim-skeleton h-3 w-full rounded" />
              <div className="jardim-skeleton h-3 w-2/3 rounded" />
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/** Keep the outgoing placeholder decorative and non-interactive during reveal. */
export function SurfaceReveal({
  loading,
  children,
  label,
}: {
  loading: boolean;
  children: ReactNode;
  label?: string;
}) {
  const [retained, setRetained] = useState(loading);
  useEffect(() => {
    if (loading) {
      setRetained(true);
      return;
    }
    if (!retained) return;
    const timeout = window.setTimeout(() => setRetained(false), 400);
    return () => window.clearTimeout(timeout);
  }, [loading, retained]);
  return (
    <div className="jardim-surface-reveal" aria-busy={loading}>
      {loading ? (
        <SurfaceLoading label={label} />
      ) : (
        <div className={retained ? 'jardim-reveal-content' : undefined}>{children}</div>
      )}
      {!loading && retained && (
        <div aria-hidden="true" className="jardim-reveal-placeholder">
          <SurfaceLoading label={label} />
        </div>
      )}
    </div>
  );
}
