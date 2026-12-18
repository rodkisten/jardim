"use client"
import { useState } from "react"
import { Button } from "../../../packages/girassol/src/react/button"
export function GardenCounter({
  initial,
  min,
  max,
}: {
  initial: number
  min: number
  max: number
}) {
  const [value, setValue] = useState(initial)
  return (
    <div className="flex items-center justify-between gap-3">
      <Button
        variant="outline"
        size="icon"
        className="rounded-full"
        aria-label="Diminuir"
        disabled={value <= min}
        onClick={() => setValue((n) => Math.max(min, n - 1))}
      >
        −
      </Button>
      <output aria-live="polite" className="text-3xl tabular-nums">
        {value}
      </output>
      <Button
        variant="outline"
        size="icon"
        className="rounded-full"
        aria-label="Aumentar"
        disabled={value >= max}
        onClick={() => setValue((n) => Math.min(max, n + 1))}
      >
        +
      </Button>
    </div>
  )
}
