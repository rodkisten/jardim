import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

type Props = {
  book?: string;
  chapter?: string;
  verses?: string;
  onBible: () => void;
  onBook: () => void;
};

export function BibleBreadcrumbs({
  book,
  chapter,
  verses,
  onBible,
  onBook,
}: Props) {
  return (
    <nav
      aria-label="Localização na Bíblia"
      className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
    >
      <Link
        to="/faith"
        className="shrink-0 transition-colors hover:text-foreground"
      >
        Santuário
      </Link>
      <ChevronRight aria-hidden="true" className="size-3 shrink-0 opacity-50" />
      <button
        type="button"
        onClick={onBible}
        className="shrink-0 transition-colors hover:text-foreground"
        aria-current={!book ? "page" : undefined}
      >
        Bíblia
      </button>
      {book && (
        <>
          <ChevronRight
            aria-hidden="true"
            className="size-3 shrink-0 opacity-50"
          />
          <button
            type="button"
            onClick={onBook}
            aria-current={!chapter ? "page" : undefined}
            className="truncate transition-colors hover:text-foreground"
          >
            {book}
          </button>
        </>
      )}
      {book && chapter && (
        <>
          <ChevronRight
            aria-hidden="true"
            className="size-3 shrink-0 opacity-50"
          />
          <span
            aria-current="page"
            className="shrink-0 font-medium text-foreground"
          >
            {chapter}
            {verses ? ":" + verses : ""}
          </span>
        </>
      )}
    </nav>
  );
}
