import { DropdownMenu } from "radix-ui";
import { ChevronDown, Plus, X } from "lucide-react";
import { options, type Filter } from "../lib/query";

export function QueryFilters({ filters, onChange }: { filters: Filter[]; onChange: (filters: Filter[]) => void }) {
  const menuClass = "z-[60] min-w-40 rounded-xl border border-border bg-background p-1 text-foreground shadow-xl isolate opacity-100 max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto";
  const itemClass = "cursor-pointer rounded-md px-3 py-2 text-sm outline-none data-[highlighted]:bg-muted";
  return (
    <div role="group" aria-label="Filtros de pesquisa" className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
      {filters.map((filter, index) => (
        <span key={index} className="inline-flex items-center rounded-full border border-border bg-muted/50 text-xs">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger className="flex min-h-9 items-center gap-1 rounded-l-full px-3">
              {filter.not ? "Não " : ""}{filter.key === "in" ? "Em" : "É"}: <strong>{filter.value}</strong><ChevronDown className="size-3" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal><DropdownMenu.Content className={menuClass} sideOffset={5} align="start" collisionPadding={12}>
              {options[filter.key].map((value) => <DropdownMenu.Item key={value} className={itemClass} onSelect={() => onChange(filters.map((f, i) => i === index ? { ...f, value } : f))}>{value}</DropdownMenu.Item>)}
              <DropdownMenu.Item className={itemClass} onSelect={() => onChange(filters.map((f, i) => i === index ? { ...f, not: !f.not } : f))}>Inverter filtro</DropdownMenu.Item>
            </DropdownMenu.Content></DropdownMenu.Portal>
          </DropdownMenu.Root>
          <button type="button" aria-label={"Remover filtro " + filter.value} className="grid min-h-9 w-9 place-items-center rounded-r-full border-l border-border" onClick={() => onChange(filters.filter((_, i) => i !== index))}><X className="size-3" /></button>
        </span>
      ))}
      <DropdownMenu.Root>
        <DropdownMenu.Trigger className="flex min-h-9 items-center gap-1 rounded-full border border-dashed border-border px-3 text-xs text-muted-foreground"><Plus className="size-3" />Filtro</DropdownMenu.Trigger>
        <DropdownMenu.Portal><DropdownMenu.Content className={menuClass} sideOffset={5} align="start" collisionPadding={12}>
          {Object.entries(options).flatMap(([key, values]) => values.map((value) => <DropdownMenu.Item key={key + value} className={itemClass} onSelect={() => onChange([...filters.filter((f) => f.key !== key), { key: key as Filter["key"], value, not: false }])}>{key === "in" ? "Em" : "É"}: {value}</DropdownMenu.Item>))}
        </DropdownMenu.Content></DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}
