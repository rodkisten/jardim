import { Ellipsis } from "lucide-react";
import { weatherGlassSurface } from "./WeatherDetails";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "./ui/dropdown-menu";

export function WeatherMenu({
  refreshDisabled,
  saveDisabled,
  onRefresh,
  onSave,
  onChoose,
}: {
  refreshDisabled: boolean;
  saveDisabled: boolean;
  onRefresh: () => void;
  onSave: () => void;
  onChoose: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Opções do clima"
          className={
            weatherGlassSurface +
            " flex size-11 shrink-0 items-center justify-center rounded-full text-white transition-transform duration-200 motion-safe:active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
          }
        >
          <Ellipsis className="size-4" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled={refreshDisabled} onSelect={onRefresh}>
          Atualizar clima
        </DropdownMenuItem>
        <DropdownMenuItem disabled={saveDisabled} onSelect={onSave}>
          Guardar previsão
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onChoose}>Trocar cidade</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
