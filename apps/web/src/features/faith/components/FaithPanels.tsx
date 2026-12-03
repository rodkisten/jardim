import { PrayerLibrary, ChurchDates } from '../../../components/FaithLibrary';
import { Novena } from '../../../components/Novena';
import { DimensionNotes } from '../../../components/DimensionNotes';
import { Rosarium } from '../../../components/Rosarium';
import { Lectio } from '../../../components/Lectio';
import { validDate, readings } from '../../../utils/faith';
import type { useFaithPage } from '../hooks/useFaithPage';
import { FaithReader } from './FaithReader';
import { FaithSaints } from './FaithSaints';
import { FaithCalendar } from './FaithCalendar';
export function FaithPanels({ state }: { state: ReturnType<typeof useFaithPage> }) {
  const { date, navigate, data, rosary, view } = state;
  const panels: Record<string, React.ReactNode> = {
    novenas: <Novena />,
    prayers: <PrayerLibrary category="saints" />,
    ejaculations: <PrayerLibrary category="short" />,
    dates: (
      <ChurchDates
        date={date}
        onSelect={(value) => {
          void navigate({
            search: (old) => ({ ...old, date: value, view: 'calendar', reading: undefined }),
          });
        }}
      />
    ),
    calendar: (
      <FaithCalendar data={data} />
    ),
    rosary: <Rosarium key={date + rosary.type} date={date} rosary={rosary} />,
    readings: (
      <FaithReader state={state} />
    ),
    lectio: validDate(date) && (
      <Lectio
        key={date}
        date={date}
        passages={data?.readings.status === 'available' ? readings(data.readings.items) : []}
      />
    ),
    saints: (
      <FaithSaints data={data} />
    ),
    notes: <DimensionNotes dimension="fé" kinds={['oração', 'intenção', 'gratidão', 'reflexão']} />,
  };
  return panels[view];
}
