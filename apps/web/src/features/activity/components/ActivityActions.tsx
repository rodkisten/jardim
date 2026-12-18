import { DisplayDate } from "../../../components/DisplayDate";
import { useState } from "react";
import { ArrowUpRight, Check, Copy, Ellipsis, Info } from "lucide-react";
import { Button } from "../../../components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "../../../components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "../../../components/ui/dialog";
import type { ActivityRecord } from "../lib/types";
import { labels } from "../lib/formatting";

export function ActivityActions({
  item,
  href,
  overlay = false,
}: {
  item: ActivityRecord;
  href?: string;
  overlay?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const payload = JSON.stringify(item, null, 2);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Ações da atividade"
            className={`grid size-9 shrink-0 place-items-center rounded-lg focus-visible:ring-2 focus-visible:ring-ring ${overlay ? "text-white hover:bg-white/20" : "text-muted-foreground hover:bg-muted"}` }
          >
            <Ellipsis className="size-5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="bg-card text-card-foreground border-border shadow-xl"
        >
          {href && (
            <DropdownMenuItem asChild>
              <a href={href} target="_blank" rel="noopener noreferrer">
                <ArrowUpRight /> Abrir
              </a>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setOpen(true)}>
            <Info /> Detalhes da captura
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[80dvh] overflow-y-auto">
          <DialogTitle>Detalhes da captura</DialogTitle>
          <div className="space-y-2 rounded-xl bg-muted/60 p-3 text-xs">
            <p className="break-words">{item.detail}</p>
            <p>
              <span className="text-muted-foreground">Origem: </span>
              {labels[item.source]}
            </p>
            <p>
              <span className="text-muted-foreground">Dispositivo: </span>
              {item.device || "Desconhecido"}
            </p>
            <p>
              <span className="text-muted-foreground">Recebido: </span>
              <DisplayDate value={item.receivedAt} />
            </p>
            {href && (
              <a
                className="inline-flex max-w-full items-center gap-1 break-all text-primary underline underline-offset-2"
                href={href}
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir endereço <ArrowUpRight className="size-3 shrink-0" />
              </a>
            )}
            <pre className="max-h-40 overflow-auto rounded-lg bg-background p-2 text-[11px] whitespace-pre-wrap break-all">
              {payload}
            </pre>
            <Button
              size="xs"
              variant="outline"
              onClick={() =>
                void navigator.clipboard
                  .writeText(payload)
                  .then(() => setCopied(true))
              }
            >
              {copied ? <Check /> : <Copy />}
              {copied ? "Copiado" : "Copiar JSON"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
