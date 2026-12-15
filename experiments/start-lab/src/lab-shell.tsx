import type { ReactNode } from "react";
export function LabShell({children}: {children: ReactNode}) {
  return <div className="min-h-dvh bg-background text-foreground">
    <header className="sticky top-0 z-10 border-b border-border/70 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-4">
        <a href="/" className="flex items-center gap-2 font-serif text-lg font-semibold"><span aria-hidden="true">✳</span> O jardim do Rod</a>
        <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">RSC Lab</span>
      </div>
    </header>
    <main className="mx-auto max-w-5xl space-y-6 px-5 py-8 sm:py-12">
      <div className="space-y-3"><p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">Laboratório / Alexandria</p><h1 className="font-serif text-4xl leading-tight tracking-tight sm:text-5xl">Um jardim em transformação.</h1><p className="max-w-xl text-sm leading-relaxed text-muted-foreground">Uma leitura renderizada no servidor, com pequenas ilhas de interatividade.</p></div>
      {children}
      <footer className="border-t border-border pt-4 text-xs text-muted-foreground">Ambiente experimental · Dados sintéticos · Sem acesso à produção</footer>
    </main>
  </div>;
}
