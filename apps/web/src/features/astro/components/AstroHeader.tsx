import { Sun } from "lucide-react";
export function AstroHeader({
  needsProfile,
  onCreateProfile,
}: {
  needsProfile: boolean;
  onCreateProfile: () => void;
}) {
  return (
    <header className="astro-observatory">
      <div className="astro-orbits" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="relative space-y-2">
        <p className="jardim-eyebrow text-primary">Seu universo interior</p>
        <h1 className="jardim-editorial text-3xl sm:text-4xl">Observatório</h1>
        <p className="max-w-xs text-sm text-muted-foreground">
          O céu, seus ciclos e suas conexões.
        </p>
        {needsProfile && (
          <button
            type="button"
            className="astro-quick-link"
            onClick={onCreateProfile}
          >
            <Sun aria-hidden="true" className="size-4" /> Completar meu perfil
            natal
          </button>
        )}
      </div>
    </header>
  );
}
