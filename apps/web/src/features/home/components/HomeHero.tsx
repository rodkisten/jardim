import { WeatherCard } from "../../../components/WeatherCard"
import { Link } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { HomeHeroSurface } from "./HomeHeroSurface"
export function HomeHero({
  heading,
  now,
  diary,
  weather = false,
}: {
  heading?: import("react").ReactNode
  now: Date
  diary: boolean
  weather?: boolean
}) {
  return (
    <HomeHeroSurface
      now={now}
      editorial={heading}
      wrap={
        weather ? (heading) => <WeatherCard heading={heading} /> : undefined
      }
      action={
        diary && !weather ? (
          <Link
            to="/diary"
            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
          >
            <Plus className="size-4" /> Nova memória
          </Link>
        ) : undefined
      }
    />
  )
}
