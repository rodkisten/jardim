import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  PanelLeft,
  PanelLeftClose,
  MoonStar,
  BookOpen,
  Heart,
  Settings,
} from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "../components/ui/sheet";
import { useModules } from "../hooks/useModules";
import { BottomNavigation } from "./BottomNavigation";

export function ReaderNavigation({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const { modules } = useModules();
  const close = () => setOpen(false);
  const extras = [
    { to: "/astro", label: "Astro", icon: MoonStar, visible: modules.astro },
    {
      to: "/herbarium",
      label: "Herbário",
      icon: BookOpen,
      visible: modules.herbarium,
    },
    {
      to: "/mood",
      label: "Clima interior",
      icon: Heart,
      visible: modules.mood,
    },
    { to: "/settings", label: "Configurações", icon: Settings, visible: true },
  ] as const;
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Abrir navegação principal"
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-background/70 backdrop-blur-xl shadow-sm hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-neutral-400"
        >
          <PanelLeft className="size-5" />
        </button>
      </SheetTrigger>
      <SheetContent
        side="left"
        showCloseButton={false}
        overlayClassName="!bg-black/15 backdrop-blur-[1px] duration-200 motion-reduce:animate-none"
        className="!inset-y-2 !left-2 !h-auto !w-[216px] max-w-[80vw] gap-3 overflow-y-auto rounded-2xl !border-0 !bg-neutral-900/85 backdrop-blur-2xl backdrop-saturate-150 p-3 text-neutral-200 shadow-[0_16px_48px_#0006,inset_0_1px_0_#ffffff20,inset_1px_0_0_#ffffff0d] data-[state=open]:!duration-200 data-[state=closed]:!duration-150 motion-reduce:!animate-none"
      >
        <SheetHeader className="flex-row items-center justify-between gap-2 p-1 text-left">
          <SheetTitle className="!font-sans text-sm font-semibold !text-neutral-100">
            Jardim
          </SheetTitle>
          <SheetDescription className="sr-only">
            Navegação principal
          </SheetDescription>
          <SheetClose
            className="grid size-8 place-items-center rounded-md text-neutral-400 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-neutral-400"
            aria-label="Recolher navegação"
          >
            <PanelLeftClose className="size-4" />
          </SheetClose>
        </SheetHeader>
        <BottomNavigation
          pathname={pathname}
          editing={false}
          rail
          onNavigate={close}
        />
        <div className="border-t border-white/10 pt-3">
          <p className="px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-neutral-500">
            Mais
          </p>
          {extras
            .filter((item) => item.visible)
            .map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                onClick={close}
                className="flex min-h-10 items-center gap-2.5 rounded-lg px-2 text-[13px] text-neutral-300 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-neutral-400"
              >
                <Icon className="size-4 text-neutral-400" />
                {label}
              </Link>
            ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
