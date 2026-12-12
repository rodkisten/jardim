import { useState } from "react";
import { Button } from "../../components/ui/button";
import { parseGardenBlock } from "./schema";
import type { GardenBlock } from "./schema";
import { Frame } from "./widget-shared";

type Study = Extract<GardenBlock, { type: "quiz" | "study-card" }>;
type Quiz = Extract<Study, { type: "quiz" }>;

function InlineField({
  label,
  value,
  change,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
}) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <textarea
        rows={2}
        className="w-full rounded-md border border-border bg-background p-2 text-base"
        value={value}
        onChange={(event) => change(event.target.value)}
      />
    </label>
  );
}

function QuizFields({
  block,
  change,
}: {
  block: Quiz;
  change: (next: Quiz) => void;
}) {
  function update(index: number, question: Quiz["questions"][number]) {
    change({
      ...block,
      questions: block.questions.map((previous, i) =>
        i === index ? question : previous,
      ),
    });
  }
  return (
    <div className="space-y-4">
      {block.questions.map((question, index) => (
        <fieldset
          key={question.id}
          className="space-y-2 border-b border-border pb-3"
        >
          <InlineField
            label={`Questão ${index + 1}`}
            value={question.prompt}
            change={(prompt) => update(index, { ...question, prompt })}
          />
          {question.options.map((option, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="radio"
                aria-label={`Marcar alternativa ${i + 1} como correta`}
                checked={question.correctIndex === i}
                onChange={() => update(index, { ...question, correctIndex: i })}
              />
              <input
                aria-label={`Alternativa ${i + 1}`}
                className="min-w-0 flex-1 rounded-md border border-border bg-background p-2"
                value={option}
                onChange={(event) =>
                  update(index, {
                    ...question,
                    options: question.options.map((value, j) =>
                      j === i ? event.target.value : value,
                    ),
                  })
                }
              />
            </div>
          ))}
          <InlineField
            label="Explicação"
            value={question.explanation}
            change={(explanation) =>
              update(index, { ...question, explanation })
            }
          />
        </fieldset>
      ))}
    </div>
  );
}

function StudyFields({
  block,
  change,
}: {
  block: Extract<Study, { type: "study-card" }>;
  change: (next: Study) => void;
}) {
  return (
    <>
      <InlineField
        label="Subtítulo"
        value={block.subtitle ?? ""}
        change={(subtitle) => change({ ...block, subtitle })}
      />
      <InlineField
        label="Conteúdo"
        value={block.content}
        change={(content) => change({ ...block, content })}
      />
      <InlineField
        label="URL da imagem (HTTPS)"
        value={block.image?.url ?? ""}
        change={(url) =>
          change({
            ...block,
            image: url
              ? { ...block.image, url, alt: block.image?.alt ?? block.title }
              : undefined,
          })
        }
      />
      {block.image && (
        <InlineField
          label="Descrição da imagem"
          value={block.image.alt}
          change={(alt) =>
            change({ ...block, image: { ...block.image!, alt } })
          }
        />
      )}
    </>
  );
}

export function StudyInlineEditor({
  source,
  save,
}: {
  source: string;
  save: (value: string) => void;
}) {
  const [draft, setDraft] = useState<Study | null>(null);
  const parsed = parseGardenBlock(source);
  if (
    !parsed.ok ||
    (parsed.block.type !== "quiz" && parsed.block.type !== "study-card")
  )
    return null;
  if (!draft)
    return (
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setDraft(parsed.block as Study)}
      >
        Editar neste card
      </Button>
    );
  const serialized = JSON.stringify(draft, null, 2);
  return (
    <Frame title="Editar card">
      <div className="space-y-3">
        <InlineField
          label="Título"
          value={draft.title}
          change={(title) => setDraft({ ...draft, title })}
        />
        {draft.type === "quiz" ? (
          <QuizFields block={draft} change={setDraft} />
        ) : (
          <StudyFields block={draft} change={setDraft} />
        )}
        <div className="flex gap-2">
          <Button
            disabled={!parseGardenBlock(serialized).ok}
            onClick={() => {
              save(serialized);
              setDraft(null);
            }}
          >
            Salvar
          </Button>
          <Button variant="outline" onClick={() => setDraft(null)}>
            Cancelar
          </Button>
        </div>
      </div>
    </Frame>
  );
}
