import { GardenPageHeader } from "@rodkisten/girassol/react"
import { SurfacePanels } from "../../../components/SurfacePanels"
import { MoodTrends } from "../../../components/MoodTrends"
import { useMoodEntries } from "../../../utils/mood-db"
import { useMoodEditor } from "../hooks/useMoodEditor"
import { useMoodCalendar } from "../hooks/useMoodCalendar"
import { MoodCheckin } from "../components/MoodCheckin"
import { MoodCalendar } from "../components/MoodCalendar"
import { MoodHistory } from "../components/MoodHistory"
export function Mood() {
  const { entries, error, loading } = useMoodEntries()
  const editor = useMoodEditor()
  const calendar = useMoodCalendar(entries)
  return (
    <div className="space-y-5">
      <GardenPageHeader
        title="Clima Interior"
        category="Cuidado e autoconhecimento"
        description="Um espaço para observar seus dias, sem julgamentos."
      />
      <SurfacePanels
        surface="mood"
        labels={{
          checkin: "Check-in",
          calendar: "Calendário",
          trends: "Tendências",
          history: "Histórico",
        }}
        panels={{
          checkin: <MoodCheckin state={editor} />,
          calendar: <MoodCalendar entries={entries} state={calendar} />,
          trends: (
            <MoodTrends
              entries={entries.filter((e) => e.day.startsWith(calendar.month))}
            />
          ),
          history: (
            <MoodHistory
              entries={entries}
              visible={calendar.visible}
              loading={loading}
              error={error}
              state={editor}
            />
          ),
        }}
      />
    </div>
  )
}
