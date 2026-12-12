import { useNavigate, useSearch } from "@tanstack/react-router";
import type { HouseSystem } from "../../../utils/astro-houses";
import type { AtlasTarget } from "../components/AtlasInterpretation";
export function useSkyChartNavigation(natal: boolean, chartId?: string) {
  const search = useSearch({ from: "/astro" });
  const navigate = useNavigate({ from: "/astro" });
  const ownsTarget = natal
    ? !!chartId && search.chart === chartId
    : !search.chart || search.view === "sky";
  const target: AtlasTarget | undefined =
    ownsTarget && search.atlasKind && search.atlasLabel
      ? { kind: search.atlasKind, label: search.atlasLabel }
      : undefined;
  const system: HouseSystem = search.houseSystem ?? "equal";
  const selected = target?.kind === "planet" ? target.label : "";
  const setTarget = (next?: AtlasTarget) =>
    void navigate({
      resetScroll: false,
      search: (old) => ({
        ...old,
        view: natal ? "maps" : "sky",
        chart: natal ? chartId : undefined,
        atlasKind: next?.kind,
        atlasLabel: next?.label,
      }),
    });
  const setSystem = (next: HouseSystem) =>
    void navigate({
      resetScroll: false,
      search: (old) => ({
        ...old,
        houseSystem: next === "whole" ? "whole" : undefined,
      }),
    });
  const showAspects = !search.hideAspects;
  const setShowAspects = (show: boolean) =>
    void navigate({
      resetScroll: false,
      search: (old) => ({ ...old, hideAspects: show ? undefined : true }),
    });
  const tab = search.atlasSection ?? "planets";
  return {
    navigate,
    target,
    system,
    selected,
    setTarget,
    setSystem,
    showAspects,
    setShowAspects,
    tab,
  };
}
