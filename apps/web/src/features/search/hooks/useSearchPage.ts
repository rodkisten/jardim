import { matchesHashtag } from "../../../utils/hashtags";
import { useModules } from "../../../hooks/useModules";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { localDay, selectMemories } from "../../../utils/timeline";
import { useMemories } from "../../../hooks/useMemories";
import { useImageOcr } from "../../../utils/use-image-ocr";
import { useCloudOcrSearch } from "../../../utils/use-cloud-ocr-search";
import { imageOcrMatch } from "../../../utils/image-ocr-match";
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export function useSearchPage() {
  const preferences = useModules();
  const state = useMemories();
  const ocr = useImageOcr(state.memories);
  const { q: query = "", tag, view, kind } = useSearch({ from: "/search" });
  const navigate = useNavigate({ from: "/search" });
  const setQuery = (q: string) =>
    void navigate({
      search: (old) => ({ ...old, q: q || undefined }),
      replace: true,
    });
  const {
    matches: cloudMatches,
    ranks,
    publications,
    library,
    libraryUnavailable,
    audio,
    audioUnavailable,
  } = useCloudOcrSearch(state.memories, query);
  const localMatching = selectMemories(state.memories, {
    period: "all",
    source: "all",
    anchor: localDay(new Date(), zone),
    query,
    timeZone: zone,
    imageText: ocr.text,
  });
  const localIds = new Set(localMatching.map((memory) => memory.id));
  const matching = [
    ...localMatching,
    ...state.memories.filter(
      (memory) => ranks.has(memory.id) && !localIds.has(memory.id),
    ),
  ].sort((a, b) => (ranks.get(b.id) ?? 0) - (ranks.get(a.id) ?? 0));
  const publicationMatches = new Set(
    selectMemories(state.memories, {
      period: "all",
      source: "all",
      anchor: localDay(new Date(), zone),
      query,
      timeZone: zone,
    }).map((memory) => memory.id),
  );
  const audioIds = new Set(audio.map((hit) => hit.memoryId));
  const filtered = matching.filter((memory) => {
    if (kind === "audio") return audioIds.has(memory.id);
    if (kind === "image")
      return (
        cloudMatches.has(memory.id) || !!imageOcrMatch(memory, ocr.jobs, query)
      );
    if (kind === "publication")
      return publications.has(memory.id) || publicationMatches.has(memory.id);
    return true;
  });
  const memories = filtered.filter(
    (memory) => !tag || matchesHashtag(memory, tag),
  );
  return {
    preferences,
    state,
    query,
    tag,
    view,
    navigate,
    setQuery,
    matching: filtered,
    kind,
    library,
    libraryUnavailable,
    memories,
    ocr,
    cloudMatches,
    audio,
    audioUnavailable,
  };
}
