import { useState } from "react";
import { Button } from "../../components/ui/button";
import type { GardenBlock } from "./schema";
import { Frame, MarkdownText } from "./widget-shared";

type Quiz = Extract<GardenBlock, { type: "quiz" }>;

function Question({
  question,
  answer,
  submitted,
  onAnswer,
}: {
  question: Quiz["questions"][number];
  answer?: number;
  submitted: boolean;
  onAnswer: (index: number) => void;
}) {
  return (
    <fieldset className="space-y-2" disabled={submitted}>
      <legend className="font-medium">{question.prompt}</legend>
      {question.options.map((option, index) => (
        <label
          key={index}
          className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3"
        >
          <input
            type="radio"
            className="mt-1 accent-primary"
            checked={answer === index}
            onChange={() => onAnswer(index)}
          />
          <span>{option}</span>
        </label>
      ))}
      {submitted && (
        <div role="status" className="rounded-lg bg-muted p-3">
          <strong>
            {answer === question.correctIndex
              ? "Correto!"
              : "Resposta correta: " + question.options[question.correctIndex]}
          </strong>
          <MarkdownText source={question.explanation} />
        </div>
      )}
    </fieldset>
  );
}

export function QuizWidget({ block }: { block: Quiz }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const score = block.questions.filter(
    (q) => answers[q.id] === q.correctIndex,
  ).length;
  return (
    <Frame title={block.title}>
      <div className="space-y-5">
        {block.questions.map((question) => (
          <Question
            key={question.id}
            question={question}
            answer={answers[question.id]}
            submitted={submitted}
            onAnswer={(index) =>
              setAnswers((previous) => ({ ...previous, [question.id]: index }))
            }
          />
        ))}
        {submitted ? (
          <>
            <p role="status" className="text-center text-lg font-semibold">
              {score}/{block.questions.length} acertos
            </p>
            <Button
              className="w-full"
              variant="outline"
              onClick={() => {
                setAnswers({});
                setSubmitted(false);
              }}
            >
              Refazer exercício
            </Button>
          </>
        ) : (
          <Button
            className="w-full"
            disabled={Object.keys(answers).length !== block.questions.length}
            onClick={() => setSubmitted(true)}
          >
            Corrigir respostas
          </Button>
        )}
      </div>
    </Frame>
  );
}
