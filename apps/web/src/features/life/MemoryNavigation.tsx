import { Button } from "@rodkisten/girassol/react";

export type MemoryView = "timeline" | "inbox" | "context" | "album";

const tabs = [
  { id: "timeline", label: "Timeline" },
  { id: "inbox", label: "Sementes" },
  { id: "context", label: "Pessoas e capítulos" },
  { id: "album", label: "Acervo" },
] as const;

export function MemoryNavigation({
  view,
  onChange,
  onCapture,
}: {
  view: MemoryView;
  onChange: (view: MemoryView) => void;
  onCapture: () => void;
}) {
  return (
    <nav aria-label="Lembranças" className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Button
          key={tab.id}
          variant={view === tab.id ? "default" : "outline"}
          aria-pressed={view === tab.id}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </Button>
      ))}
      <Button onClick={onCapture}>Nova lembrança</Button>
    </nav>
  );
}
