import { useEffect, useState } from "react";
import Dexie, { type Table } from "dexie";
import { Button } from "@rodkisten/girassol/react";
import { Highlighter } from "lucide-react";

type Mark = { id: string; verses: number[] };
class ScriptureDB extends Dexie {
  marks!: Table<Mark, string>;
  constructor() {
    super("jardim-scripture");
    this.version(1).stores({ marks: "id" });
  }
}
const store = new ScriptureDB();

export function ScriptureText({
  id,
  content,
  fontSize,
}: {
  id: string;
  content: string;
  fontSize: number;
}) {
  const [marks, setMarks] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    void store.marks
      .get(id)
      .then((record) => {
        if (!active) return;
        setMarks(record?.verses ?? []);
        setReady(true);
      })
      .catch(() => {
        if (active) setError("Marcações locais indisponíveis.");
      });
    return () => {
      active = false;
    };
  }, [id]);
  const parts = content.split(/(\d{1,3})(?=[A-Za-zÀ-ÿ])/g);
  async function toggle(verse: number) {
    if (saving) return;
    setSaving(true);
    const next = marks.includes(verse)
      ? marks.filter((n) => n !== verse)
      : [...marks, verse];
    try {
      await store.marks.put({ id, verses: next });
      setMarks(next);
      setError("");
    } catch {
      setError("Não foi possível guardar a marcação.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="space-y-4">
      <Button
        variant={editing ? "default" : "outline"}
        disabled={!ready}
        onClick={() => setEditing(!editing)}
      >
        <Highlighter className="size-4" />
        {editing ? "Concluir marcações" : "Marcar versículos"}
      </Button>
      {editing && (
        <p className="text-sm text-muted-foreground">
          Toque em um versículo para destacar ou remover a marcação.
        </p>
      )}
      <p
        className="whitespace-pre-wrap font-serif"
        style={{ fontSize, lineHeight: 1.75 }}
      >
        {parts[0]}
        {parts.slice(1).map((part, i) => {
          if (i % 2 !== 0) return null;
          const verse = Number(part);
          const marked = marks.includes(verse);
          const body = (
            <>
              <sup className="mr-1 text-primary">{part}</sup>
              {parts[i + 2]}
            </>
          );
          const style = marked ? "rounded bg-primary/20" : "";
          return editing ? (
            <button
              key={i}
              type="button"
              aria-pressed={marked}
              disabled={saving}
              onClick={() => void toggle(verse)}
              className={style + " inline text-left font-inherit"}
            >
              {body}
            </button>
          ) : (
            <span key={i} className={style}>
              {body}
            </span>
          );
        })}
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
