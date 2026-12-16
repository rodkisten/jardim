import { readingModel } from "../../../web/src/features/faith/components/scriptorium-reading-model"
import type { ReadingUnit } from "../../../web/src/features/faith/components/scriptorium-source"

// Read-only surface; the existing interactive reader owns selection and annotations.
export function ReadingSurface({ units }: { units: ReadingUnit[] }) {
  return (
    <div className="mx-auto max-w-prose space-y-8">
      {units.map((unit) => {
        const model = readingModel(unit)
        return (
          <article
            key={model.id}
            data-ordinal={model.ordinal}
            className="space-y-4"
          >
            <h2 className="font-serif text-2xl tracking-tight">
              {model.reference}
            </h2>
            {model.blocks.map((block) => (
              <div
                key={block.start}
                data-start={block.start}
                data-end={block.end}
                className={
                  block.kind === "heading"
                    ? "whitespace-pre-wrap font-serif text-xl font-semibold"
                    : block.kind === "note"
                      ? "whitespace-pre-wrap text-sm text-muted-foreground"
                      : "whitespace-pre-wrap font-serif text-lg leading-relaxed"
                }
              >
                {block.text}
              </div>
            ))}
          </article>
        )
      })}
    </div>
  )
}
