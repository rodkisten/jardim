import { useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { LayoutSortable, LayoutItem } from "../../../components/LayoutSortable";
import { LayoutEditToggle } from "../../../components/LayoutEditToggle";
import { useLayoutEditing } from "../../../hooks/useLayoutEditing";
import {
  useSurfaceLayout,
  reorderSurface,
} from "../../../hooks/useSurfaceLayout";
import { useAstroProfiles } from "../../../utils/astro-db";
import { AstroOracle } from "../components/AstroOracle";
import { LunarCalendar } from "../components/LunarCalendar";
import { AstroCompare } from "../components/AstroCompare";
import { CelestialLibrary } from "../components/CelestialLibrary";
import { AstroHeader } from "../components/AstroHeader";
import { AstroNavigation } from "../components/AstroNavigation";
import { AstroSkyPanel } from "../components/AstroSkyPanel";
import { AstroDatePanel } from "../components/AstroDatePanel";
import { AstroProfileForm } from "../components/AstroProfileForm";
import { AstroProfileList } from "../components/AstroProfileList";
import { useAstroProfileForm } from "../hooks/useAstroProfileForm";
import "../astro-observatory.css";

const labels = {
  sky: "Mapa do céu",
  date: "Céu por data",
  profile: "Perfil astral",
  oracle: "Oráculo",
  lunar: "Calendário lunar",
  compare: "Comparação",
  maps: "Seus mapas",
};

export function Astro() {
  const { profiles, loading, error } = useAstroProfiles();
  const {
    date = new Date().toISOString().slice(0, 10),
    time: skyTime = "12:00",
    profile: editing,
    view,
    chart,
  } = useSearch({ from: "/astro" });
  const navigate = useNavigate({ from: "/astro" });
  const self = profiles.find((profile) => profile.self);
  const personal = self?.birthTime && self.utcOffset ? self : undefined;
  const currentView = view ?? (personal ? "maps" : "sky");
  const currentChart =
    chart && profiles.some((profile) => profile.id === chart)
      ? chart
      : !view
        ? personal?.id
        : undefined;
  const selectedProfile = profiles.find((profile) => profile.id === editing);
  const setEditing = (id: string | null) =>
    void navigate({
      search: (old) => ({
        ...old,
        profile: id ?? undefined,
        view: id ? "profile" : "maps",
        atlasKind: undefined,
        atlasLabel: undefined,
      }),
    });
  const profileForm = useAstroProfileForm({
    editing,
    selectedProfile,
    onSaved: () => setEditing(null),
  });
  const setDate = (value: string) =>
    void navigate({
      resetScroll: false,
      search: (old) => ({ ...old, date: value || undefined }),
    });
  const setSkyTime = (value: string) =>
    void navigate({
      resetScroll: false,
      search: (old) => ({ ...old, time: value || undefined }),
      replace: true,
    });
  const layoutEditing = useLayoutEditing();
  const order = useSurfaceLayout("astro");
  const [layoutError, setLayoutError] = useState("");
  const instant = date + "T" + skyTime + ":00Z";
  const panels = {
    sky: <AstroSkyPanel instant={instant} />,
    date: (
      <AstroDatePanel
        date={date}
        skyTime={skyTime}
        onDateChange={setDate}
        onTimeChange={setSkyTime}
      />
    ),
    profile: (
      <AstroProfileForm
        state={profileForm}
        editing={editing}
        selectedExists={!!selectedProfile}
        onCancel={() => setEditing(null)}
      />
    ),
    oracle: (
      <AstroOracle key={date + skyTime} instant={instant} profile={self} />
    ),
    lunar: <LunarCalendar date={date} onSelect={setDate} />,
    compare: <AstroCompare profiles={profiles} instant={instant} />,
    maps: (
      <AstroProfileList
        profiles={profiles}
        loading={loading}
        error={error}
        currentChart={currentChart}
        onEdit={(profile) => setEditing(profile.id)}
        onError={profileForm.setMessage}
      />
    ),
  };

  return (
    <div className="space-y-4" data-tone="astro">
      <AstroHeader
        needsProfile={!personal}
        onCreateProfile={() =>
          void navigate({
            search: (old) => ({
              ...old,
              view: "profile",
              profile: self?.id,
              chart: undefined,
            }),
          })
        }
      />
      <AstroNavigation currentView={currentView} personalId={personal?.id} />
      <LayoutEditToggle />
      {layoutError && <p role="alert">{layoutError}</p>}
      {view === "library" && !layoutEditing && <CelestialLibrary />}
      <LayoutSortable
        order={order}
        onChange={(next) => {
          try {
            reorderSurface("astro", next);
            setLayoutError("");
          } catch {
            setLayoutError("Não foi possível salvar o layout.");
          }
        }}
      >
        {order
          .filter(
            (id) =>
              layoutEditing ||
              id === currentView ||
              (currentView === "sky" && id === "date"),
          )
          .map((id) => (
            <LayoutItem
              key={id}
              id={id}
              label={labels[id]}
              enabled={layoutEditing}
            >
              {panels[id]}
            </LayoutItem>
          ))}
      </LayoutSortable>
    </div>
  );
}
