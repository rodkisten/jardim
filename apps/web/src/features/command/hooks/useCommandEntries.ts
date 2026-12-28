import { libraryDestination } from "../../search/lib/library-destination";
import { useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { modules, useModules } from "../../../hooks/useModules";
import { useMemories } from "../../../hooks/useMemories";
import { useImageOcr } from "../../../utils/use-image-ocr";
import { imageOcrMatch } from "../../../utils/image-ocr-match";
import { normalizeOcrText } from "../../../utils/image-ocr-index";
import { mediaTime } from "../../../utils/waveform";
import { normalize, commandScore } from "../lib/scoring";
import type { CommandPreference } from "../lib/storage";

import { useCloudOcrSearch } from "../../../utils/use-cloud-ocr-search";
const shortcuts = [
  { path: "/", label: "Hoje", description: "Página inicial" },
  {
    path: "/settings",
    label: "Configurações",
    description: "Personalizar Jardim",
  },
  {
    path: "/search",
    label: "Busca completa",
    description: "Pesquisar memórias, Alexandria e Bíblia",
  },
  { path: "/inbox", label: "Inbox", description: "Caixa de entrada" },
] as const;

export function useCommandEntries(query: string, history: CommandPreference[]) {
  const preferences = useModules();
  const navigate = useNavigate();
  const { memories } = useMemories();
  const { text: imageText, jobs } = useImageOcr(memories);
  const {
    matches: cloudMatches,
    ranks,
    publications,
    library,
    libraryUnavailable,
    audio,
    audioUnavailable,
  } = useCloudOcrSearch(memories, query);
  const corpus = useMemo(
    () =>
      memories.map((memory) => ({
        memory,
        text: normalize(
          memory.title + " " + memory.body + " " + memory.tags.join(" "),
        ),
      })),
    [memories],
  );
  const term = normalize(query.trim());
  const imageTerm = normalizeOcrText(query);
  const destinations = [
    ...shortcuts,
    ...modules.filter((module) => preferences.modules[module.id]),
  ];
  const actions = destinations
    .filter(
      (item) => commandScore(item.label + " " + item.description, term) > 0,
    )
    .map((item) => ({
      key: item.path,
      label: item.label,
      description: item.description,
      run: () => void navigate({ to: item.path }),
    }));
  const results = term
    ? corpus
        .filter(
          ({ memory, text }) =>
            text.includes(term) ||
            ranks.has(memory.id) ||
            normalizeOcrText(imageText.get(memory.id) ?? "").includes(
              imageTerm,
            ),
        )
        .map(({ memory }) => memory)
        .sort((a, b) => (ranks.get(b.id) ?? 0) - (ranks.get(a.id) ?? 0))
        .slice(0, 8)
    : [];
  const extra = [
    {
      key: "faith:readings",
      label: "Liturgia e leituras",
      description: "Santuário",
      run: () => void navigate({ to: "/faith", search: { view: "readings" } }),
    },
    {
      key: "faith:novenas",
      label: "Novenas",
      description: "Santuário",
      run: () => void navigate({ to: "/faith", search: { view: "novenas" } }),
    },
    {
      key: "settings:appearance",
      label: "Aparência e cores",
      description: "Configurações",
      run: () =>
        void navigate({ to: "/settings", search: { section: "appearance" } }),
    },
  ].filter(
    (item) =>
      (!item.key.startsWith("faith:") || preferences.modules.faith) &&
      commandScore(item.label + " " + item.description, term) > 0,
  );
  const titles = new Map(memories.map((memory) => [memory.id, memory.title]));
  const entries = [
    ...actions,
    ...extra,
    ...library.slice(0, 10).map((hit) => ({
      key: hit.source + ":" + hit.editionId + ":" + hit.unitId,
      label: hit.title + " · " + hit.reference,
      description: hit.snippet,
      run: () => void navigate(libraryDestination(hit)),
    })),
    ...audio.slice(0, 10).map((hit) => ({
      key: "audio:" + hit.memoryId + ":" + hit.mediaId + ":" + hit.segmentId,
      label: (titles.get(hit.memoryId) || "Memória") + " · " + mediaTime(hit.startMs / 1000),
      description: hit.snippet,
      run: () => void navigate({
        to: "/memories/$id",
        params: { id: hit.memoryId },
        search: { audioId: hit.mediaId, audioStartMs: hit.startMs },
      }),
    })),
    ...results.map((memory) => ({
      key: memory.id,
      label: memory.title,
      description: cloudMatches.has(memory.id)
        ? "OCR · " + cloudMatches.get(memory.id)!.snippet
        : imageOcrMatch(memory, jobs, query)?.snippet
          ? "OCR · " + imageOcrMatch(memory, jobs, query)!.snippet
          : publications.get(memory.id) || memory.tags.join(" · ") || "Memória",
      run: () =>
        void navigate({ to: "/memories/$id", params: { id: memory.id } }),
    })),
  ];
  entries.sort((a, b) => {
    const pa = history.find((item) => item.key === a.key);
    const pb = history.find((item) => item.key === b.key);
    if (term)
      return (
        commandScore(b.label + " " + b.description, term) -
        commandScore(a.label + " " + a.description, term)
      );
    return (
      Number(!!pb?.favorite) - Number(!!pa?.favorite) ||
      (pb?.usedAt ?? 0) - (pa?.usedAt ?? 0)
    );
  });
  return { entries, libraryUnavailable, audioUnavailable };
}
