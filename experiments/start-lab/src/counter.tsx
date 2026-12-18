"use client"
import { useState } from "react"
import { Button } from "../../../packages/girassol/src/react/button"
import {
  Card,
  CardHeader,
  CardContent,
} from "../../../packages/girassol/src/react/card"
export function Counter() {
  const [count, setCount] = useState(0)
  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          Ilha interativa
        </p>
        <p className="font-serif text-xl">Hidratação React</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <output aria-live="polite" className="block text-3xl tabular-nums">
          {count}
        </output>
        <Button
          variant="outline"
          className="w-full rounded-full"
          onClick={() => setCount((n) => n + 1)}
        >
          Interações: {count}
        </Button>
        <Button
          variant="ghost"
          className="w-full rounded-full"
          onClick={() => setCount(0)}
        >
          Reiniciar
        </Button>
      </CardContent>
    </Card>
  )
}
