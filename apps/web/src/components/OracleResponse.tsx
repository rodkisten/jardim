import './oracle-reader.css';
import { useMemo, useState } from 'react';
import { renderMarkdown } from '../utils/markdown-engine';
import { db } from '../utils/db';
import { Button } from '@rodkisten/girassol/react';
/* The shared Markdown engine sanitizes HTML before it reaches the reader. */
function LegacyInline({ value }: { value: string }) {
  return (
    <>
      {value
        .split(/(\*\*[^*]+\*\*)/g)
        .map((part, i) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={i}>{part.slice(2, -2)}</strong>
          ) : (
            part
          ),
        )}
    </>
  );
}
function LegacyMarkdown({ text }: { text: string }) {
  return (
    <div className="oracle-prose">
      {text.split('\n').map((line, i) => {
        const heading = line.match(/^#{1,6}\s+(.+)$/);
        if (heading)
          return (
            <h3 key={i} className="jardim-editorial text-lg">
              <LegacyInline value={heading[1]} />
            </h3>
          );
        const item = line.match(/^\s*[-*]\s+(.+)$/);
        return item ? (
          <p key={i} className="pl-3">
            • <LegacyInline value={item[1]} />
          </p>
        ) : line.trim() ? (
          <p key={i}>
            <LegacyInline value={line} />
          </p>
        ) : null;
      })}
    </div>
  );
}
function Markdown({ text }: { text: string }) {
  const html = useMemo(() => renderMarkdown(text), [text]);
  return <div className="oracle-prose" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function OracleResponse({
  data,
  error,
  errorMessage,
  onClear,
  pending = false,
  archived = false,
  complete = true,
}: {
  data?: { text: string; model: string };
  error: boolean;
  errorMessage?: string;
  onClear: () => void;
  pending?: boolean;
  archived?: boolean;
  complete?: boolean;
}) {
  const [notice, setNotice] = useState(''),
    [saving, setSaving] = useState(false),
    [saved, setSaved] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(data?.text ?? '');
      setNotice('Copiado.');
    } catch {
      setNotice('Não foi possível copiar.');
    }
  }
  async function save() {
    if (!data || saving || pending || !complete || saved === data.text) return;
    setSaving(true);
    try {
      await db.plant({
        title: 'Reflexão do Oráculo',
        body: data.text + '\n\nGerado por IA: ' + data.model,
        tags: ['astro', 'oráculo', 'ia'],
      });
      setSaved(data.text);
      setNotice('Reflexão guardada como memória.');
    } catch {
      setNotice('Não foi possível guardar a reflexão.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="space-y-3">
      {error && <p role="alert">{errorMessage || 'IA indisponível. Tente novamente.'}</p>}
      {data && (
        <div className="oracle-reader">
          <Markdown text={data.text} />
          <p className="text-xs opacity-70">{data.model} · Conteúdo gerado por IA</p>
          <div className="oracle-actions">
            <Button type="button" disabled={pending} onClick={() => void copy()}>
              Copiar
            </Button>
            <Button
              type="button"
              disabled={pending || !complete || saving || saved === data.text}
              onClick={() => void save()}
            >
              {saving ? 'Guardando…' : saved === data.text ? 'Guardado' : 'Guardar memória'}
            </Button>
            {!archived && <Button
              type="button"
              onClick={() => {
                setNotice('');
                onClear();
              }}
            >
              Limpar
            </Button>}
          </div>
        </div>
      )}
      <p role="status" className="text-xs">
        {pending ? 'Gerando reflexão…' : data && !complete ? 'Leitura incompleta.' : notice}
      </p>
    </div>
  );
}
