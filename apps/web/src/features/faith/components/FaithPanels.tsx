import { Scriptorium } from "./Scriptorium";
import { PrayerLibrary, ChurchDates } from "./FaithLibrary";
import { Novena } from "./Novena";
import { DimensionNotes } from "./DimensionNotes";
import { Rosarium } from "./Rosarium";
import { Lectio } from "./Lectio";
import { validDate, readings } from "../../../utils/faith";
import type { useFaithPage } from "../hooks/useFaithPage";
import { Missal } from "./Missal";
import { FaithReader } from "./FaithReader";
import { FaithSaints } from "./FaithSaints";
import { FaithCalendar } from "./FaithCalendar";
import { FaithPublications } from "./FaithPublications";
export function FaithPanels({
  state,
}: {
  state: ReturnType<typeof useFaithPage>;
}) {
  const { date, navigate, data, rosary, view } = state;
  const panels: Record<string, React.ReactNode> = {
    formation: (
      <FaithPublications
        key="formation"
        tag="fides-et-ratio"
        empty="As aulas de formação aparecerão aqui."
      />
    ),
    scripture: <Scriptorium key="scripture" bibleOnly />,
    library: <Scriptorium key="library" />,
    novenas: <Novena />,
    prayers: <PrayerLibrary category="saints" />,
    ejaculations: <PrayerLibrary category="short" />,
    dates: (
      <ChurchDates
        date={date}
        onSelect={(value) => {
          void navigate({
            search: (old) => ({
              ...old,
              date: value,
              view: "calendar",
              reading: undefined,
            }),
          });
        }}
      />
    ),
    calendar: (
      <FaithCalendar data={data} date={date} onSelect={state.setDate} />
    ),
    rosary: <Rosarium key={date + rosary.type} date={date} rosary={rosary} />,
    missal: <Missal state={state} />,
    readings: <FaithReader state={state} />,
    lectio: validDate(date) && (
      <Lectio
        key={date}
        date={date}
        passages={
          data?.readings.status === "available"
            ? readings(data.readings.items)
            : []
        }
      />
    ),
    saints: <FaithSaints data={data} />,
    notes: (
      <DimensionNotes
        dimension="fé"
        kinds={["oração", "intenção", "gratidão", "reflexão"]}
      />
    ),
  };
  return panels[view];
}
