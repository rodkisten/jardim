import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { db } from "../../../utils/db";
import { useMemories } from "../../../hooks/useMemories";
import { kinds } from "../lib/kinds";
export function useHerbarium() {
  const state = useMemories();
  const [kind, setKind] = useState<string>(kinds[0]),
    [fragment, setFragment] = useState(""),
    [author, setAuthor] = useState(""),
    [source, setSource] = useState(""),
    [tags, setTags] = useState(""),
    [favorite, setFavorite] = useState(false);
  const {
    q: query = "",
    kind: filter = "",
    favorites: onlyFavorites = false,
  } = useSearch({ from: "/herbarium" });
  const navigate = useNavigate({ from: "/herbarium" });
  const setQuery = (q: string) =>
    void navigate({
      search: (old) => ({ ...old, q: q || undefined }),
      replace: true,
    });
  const setFilter = (kind: string) =>
    void navigate({ search: (old) => ({ ...old, kind: kind || undefined }) });
  const setOnlyFavorites = (value: boolean | ((old: boolean) => boolean)) =>
    void navigate({
      search: (old) => ({
        ...old,
        favorites:
          (typeof value === "function" ? value(!!old.favorites) : value) ||
          undefined,
      }),
    });
  const save = useMutation({
    mutationFn: async () => {
      if (!fragment.trim()) throw Error("Informe um fragmento.");
      const title = fragment.trim().replace(/\s+/g, " ").slice(0, 120);
      const body = [
        fragment.trim(),
        author.trim() ? "Autoria: " + author.trim() : "",
        source.trim() ? "Fonte: " + source.trim() : "",
      ]
        .filter(Boolean)
        .join("\n\n");
      await db.plant({
        title,
        body,
        tags: [
          ...new Set([
            "herbário",
            kind,
            ...(favorite ? ["favorito"] : []),
            ...tags
              .split(",")
              .map((t) => t.trim().toLowerCase())
              .filter(Boolean)
              .slice(0, 10),
          ]),
        ],
      });
    },
    onSuccess: () => {
      setFragment("");
      setAuthor("");
      setSource("");
      setTags("");
      setFavorite(false);
    },
  });
  const all = state.memories.filter((m) => m.tags.includes("herbário"));
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  const visible = all.filter(
    (m) =>
      (!filter || m.tags.includes(filter)) &&
      (!onlyFavorites || m.tags.includes("favorito")) &&
      (!normalized ||
        [m.title, m.body, ...m.tags]
          .join(" ")
          .toLocaleLowerCase("pt-BR")
          .includes(normalized)),
  );
  return {
    state,
    kind,
    setKind,
    fragment,
    setFragment,
    author,
    setAuthor,
    source,
    setSource,
    tags,
    setTags,
    favorite,
    setFavorite,
    query,
    setQuery,
    filter,
    setFilter,
    onlyFavorites,
    setOnlyFavorites,
    save,
    all,
    visible,
  };
}
