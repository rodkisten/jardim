import { createPortal } from "react-dom";
import { Highlighter, NotebookPen, X } from "lucide-react";
import type { SelectionAnchor } from "./scriptorium-selection";

export const annotationTones = {
  yellow: "Amarelo",
  green: "Verde",
  blue: "Azul",
  pink: "Rosa",
  purple: "Roxo",
} as const;
export type AnnotationTone = keyof typeof annotationTones;

type Props = {
  anchor: SelectionAnchor;
  color: AnnotationTone;
  disabled: boolean;
  pending: boolean;
  error: string | null;
  quote: string;
  editing: boolean;
  note: string;
  onColor: (color: AnnotationTone) => void;
  onHighlight: () => void;
  onNote: () => void;
  onNoteChange: (note: string) => void;
  onSaveNote: () => void;
  onCancel: () => void;
};

/** The portal stays above nested scroll containers and does not consume the native selection. */
export function AnnotationSelectionMenu(props: Props) {
  return createPortal(
    <section
      data-scriptorium-selection-menu
      data-editing={props.editing}
      aria-label="Anotar seleção"
      className="scriptorium-selection-menu"
      style={{ left: props.anchor.left, top: props.anchor.top }}
      onMouseDown={(event) => {
        if (
          event.target instanceof HTMLElement &&
          !event.target.closest("textarea")
        )
          event.preventDefault();
      }}
    >
      {props.editing ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            props.onSaveNote();
          }}
        >
          <blockquote className="scriptorium-selection-quote">
            {props.quote}
          </blockquote>
          <textarea
            aria-label="Sua anotação"
            placeholder="O que este trecho te diz?"
            value={props.note}
            onChange={(event) => props.onNoteChange(event.target.value)}
            rows={3}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={props.onCancel}>
              Cancelar
            </button>
            <button
              type="submit"
              className="scriptorium-selection-save"
              disabled={props.disabled || !props.note.trim()}
            >
              Salvar nota
            </button>
          </div>
        </form>
      ) : (
        <div
          className="scriptorium-selection-actions"
          role="group"
          aria-label="Ações sobre o trecho selecionado"
        >
          <button
            type="button"
            className="scriptorium-selection-action"
            title="Destacar trecho"
            aria-label="Destacar trecho"
            disabled={props.disabled}
            onClick={props.onHighlight}
          >
            <Highlighter className="size-5" />
          </button>
          <div
            className="scriptorium-selection-colors"
            aria-label="Cor do marcador"
          >
            {(Object.keys(annotationTones) as AnnotationTone[]).map((tone) => (
              <button
                type="button"
                className="scriptorium-tone"
                data-marker-tone={tone}
                key={tone}
                aria-label={"Destacar em " + annotationTones[tone]}
                aria-pressed={props.color === tone}
                onClick={() => props.onColor(tone)}
              />
            ))}
          </div>
          <button
            type="button"
            className="scriptorium-selection-action"
            title="Anotar trecho"
            aria-label="Anotar trecho"
            disabled={props.disabled}
            onClick={props.onNote}
          >
            <NotebookPen className="size-4" />
          </button>
          <button
            type="button"
            className="scriptorium-selection-action"
            aria-label="Cancelar seleção"
            onClick={props.onCancel}
          >
            <X className="size-4" />
          </button>
        </div>
      )}
      {props.pending && (
        <p role="status" className="scriptorium-selection-status">
          Salvando…
        </p>
      )}
      {props.error && (
        <p role="alert" className="scriptorium-selection-status">
          {props.error}
        </p>
      )}
    </section>,
    document.body,
  );
}
