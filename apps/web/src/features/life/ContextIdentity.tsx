import { BookOpen, Heart, UserRound } from "lucide-react";
import type { LifeContext } from "./context-domain";

export function ContextIdentity({ context, large = false }: {
  context: LifeContext;
  large?: boolean;
}) {
  const initials = context.name.trim().split(/\s+/).slice(0, 2)
    .map((part) => Array.from(part)[0] ?? "").join("").toLocaleUpperCase("pt-BR");
  const Icon = context.kind === "chapter" ? BookOpen : context.kind === "relationship" ? Heart : UserRound;
  return (
    <span aria-hidden="true" className={
      "flex shrink-0 items-center justify-center overflow-hidden font-serif " +
      (large ? "size-24 text-4xl " : "size-12 text-xl ") +
      (context.kind === "person" ? "rounded-full bg-primary/15 text-primary" :
        "rounded-2xl bg-muted text-muted-foreground")
    }>
      {context.kind === "person" && initials ? initials : <Icon className={large ? "size-10" : "size-5"} />}
    </span>
  );
}
