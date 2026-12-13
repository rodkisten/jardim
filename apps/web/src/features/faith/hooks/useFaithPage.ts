import { useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getFaith } from "../../../utils/faith-cache";
import {
  today,
  validDate,
  mysteryFor,
  mysteries,
  prayers,
  readings,
  text,
  type FaithData,
} from "../../../utils/faith";
export function useFaithPage() {
  const search = useSearch({ from: "/faith" });
  const navigate = useNavigate({ from: "/faith" });
  const date = search.date && validDate(search.date) ? search.date : today();
  const view = [
    "prayers",
    "ejaculations",
    "dates",
    "readings",
    "missal",
    "lectio",
    "rosary",
    "saints",
    "notes",
    "calendar",
    "novenas",
    "formation",
    "scripture",
    "library",
  ].includes(search.view ?? "")
    ? search.view!
    : "home";
  const readingIndex = search.reading ?? 0;
  function setDate(value: string) {
    if (validDate(value))
      void navigate({
        search: (old) => ({ ...old, date: value, reading: undefined }),
      });
  }
  function setReadingIndex(value: number) {
    void navigate({
      search: (old) => ({ ...old, reading: value || undefined }),
      replace: true,
    });
  }
  const [fontSize, updateFontSize] = useState(() => {
    try {
      const value = Number(localStorage.getItem("jardim.faith.font-size"));
      return value >= 16 && value <= 28 ? value : 19;
    } catch {
      return 19;
    }
  });
  function setFontSize(value: number) {
    updateFontSize(value);
    try {
      localStorage.setItem("jardim.faith.font-size", String(value));
    } catch {
      /* Session only. */
    }
  }
  const [immersive, setImmersive] = useState(false);
  const query = useQuery({
    queryKey: ["faith", date],
    enabled: validDate(date),
    staleTime: 3600000,
    networkMode: "always",
    queryFn: ({ signal }): Promise<FaithData> => getFaith(date, signal),
  });
  const key = mysteryFor(validDate(date) ? date : today()),
    rosary = query.data?.rosary ?? {
      type: key,
      mysteries: mysteries[key],
      prayers,
    };
  const data = query.data;
  const saintImage = data?.saints.items?.find((saint) => Boolean(saint.artwork))
    ?.artwork?.url;
  const liturgicalColor = text(data?.calendar.color).toLowerCase();
  const tone =
    (
      {
        vermelho: "#b85c50",
        verde: "#77916b",
        roxo: "#a48ac1",
        branco: "#e9dfc6",
        rosa: "#d29aa8",
      } as Record<string, string>
    )[liturgicalColor] ?? "var(--primary)";
  const passages =
    data?.readings.status === "available" ? readings(data.readings.items) : [];
  function open(id: string) {
    setImmersive(false);
    void navigate({
      search: (old) => ({
        ...old,
        view: id === "home" ? undefined : id,
        reading: undefined,
        work: undefined,
        missalSection: undefined,
        missalMode: undefined,
        missalPrayer: undefined,
      }),
    });
  }
  return {
    date,
    view,
    readingIndex,
    setDate,
    setReadingIndex,
    fontSize,
    setFontSize,
    immersive,
    setImmersive,
    query,
    rosary,
    data,
    saintImage,
    tone,
    passages,
    open,
    navigate,
  };
}
