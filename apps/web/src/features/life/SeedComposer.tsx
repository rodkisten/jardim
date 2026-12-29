import { useState } from "react";
import { Button } from "@rodkisten/girassol/react";

export function SeedComposer({
  busy,
  onSave,
  onClose,
}: {
  busy: boolean;
  onSave: (original: string) => Promise<void>;
  onClose: () => void;
}) {
  const [original, setOriginal] = useState("");

  return (
    <form
      className="space-y-4 rounded-xl border border-border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (original.trim()) void onSave(original.trim());
      }}
    >
      <h2 className="font-serif text-2xl">O que você lembra?</h2>
      <label className="block space-y-2">
        Sua lembrança
        <textarea
          className="min-h-40 w-full rounded-md border border-border bg-background p-3 text-base"
          value={original}
          maxLength={20000}
          onChange={(event) => setOriginal(event.target.value)}
          placeholder="Uma viagem, uma conversa, um dia especial..."
          required
        />
      </label>
      <p className="text-sm text-muted-foreground">
        Não precisa saber a data agora. Organize a lembrança depois.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || !original.trim()}>
          Guardar lembrança
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onClose}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
