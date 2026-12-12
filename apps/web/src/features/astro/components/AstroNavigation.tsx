import {
  Orbit,
  Sun,
  MoonStar,
  GitCompare,
  Sparkles,
  Library,
  UserRound,
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";

const sections = [
  { id: "maps", label: "Meu mapa", icon: Orbit },
  { id: "sky", label: "Céu", icon: Sun },
  { id: "lunar", label: "Lua", icon: MoonStar },
  { id: "compare", label: "Comparar", icon: GitCompare },
  { id: "oracle", label: "Oráculo", icon: Sparkles },
  { id: "library", label: "Biblioteca", icon: Library },
  { id: "profile", label: "Perfis", icon: UserRound },
] as const;

export function AstroNavigation({
  currentView,
  personalId,
}: {
  currentView: (typeof sections)[number]["id"];
  personalId?: string;
}) {
  const navigate = useNavigate({ from: "/astro" });
  return (
    <nav aria-label="Seções do Astro" className="astro-section-nav">
      {sections.map(({ id, label, icon: Icon }) => (
        <button
          key={label}
          type="button"
          aria-pressed={currentView === id}
          className="astro-section-link"
          onClick={() =>
            void navigate({
              resetScroll: false,
              search: (old) => ({
                ...old,
                view: id,
                chart: id === "maps" ? personalId : undefined,
                atlasSection: undefined,
                atlasKind: undefined,
                atlasLabel: undefined,
              }),
            })
          }
        >
          <Icon aria-hidden="true" className="size-5" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
