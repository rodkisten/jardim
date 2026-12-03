import { Link } from '@tanstack/react-router';
import { Flower2, Plus } from 'lucide-react';
export function HomeHero({ now, diary }: { now: Date; diary: boolean }) {
 return (
      <section className="jardim-hero">
        <div className="relative z-10">
          <p className="jardim-eyebrow">
            {now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h1 className="jardim-editorial mt-3 text-4xl sm:text-5xl">
            Seu jardim,
            <br />
            hoje.
          </h1>
          <p className="mt-3 max-w-64 text-sm opacity-80">
            Tudo aquilo que você vive. Tudo aquilo que te transforma.
          </p>
          {diary && (
            <Link
              to="/diary"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary-foreground px-4 py-3 text-sm font-semibold [color:var(--jardim-brand)]"
            >
              <Plus className="size-4" /> Nova memória
            </Link>
          )}
        </div>
        <Flower2 aria-hidden="true" className="jardim-hero-flower" strokeWidth={0.65} />
      </section>
 );
}
