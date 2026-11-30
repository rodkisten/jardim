import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Button, Card, CardContent } from '@rodkisten/girassol/react';
import { promptDB, type OracleFeature } from '../utils/oracle-prompts';
function Editor({ feature, initial }: { feature: OracleFeature; initial: string }) {
  const [text, setText] = useState(initial);
  const [status, setStatus] = useState('');
  async function save(value: string) {
    try {
      await promptDB.prompts.put({ feature, text: value.trim() });
      setText(value.trim());
      setStatus('Salvo neste dispositivo.');
    } catch {
      setStatus('Não foi possível salvar.');
    }
  }
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium" htmlFor={'oracle-' + feature}>
        {feature === 'astro' ? 'Oráculo Astro' : 'Faith · Lectio divina'}
      </label>
      <textarea
        id={'oracle-' + feature}
        className="min-h-32 w-full rounded-lg border border-border bg-background p-3 text-base"
        maxLength={3000}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setStatus('');
        }}
        placeholder={
          feature === 'astro'
            ? 'Ex.: conecte meu mapa natal ao céu atual e proponha reflexões práticas.'
            : 'Ex.: aprofunde o contexto histórico e as conexões com o Catecismo.'
        }
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void save(text)}>
          Salvar
        </Button>
        <Button type="button" variant="outline" onClick={() => void save('')}>
          Restaurar padrão
        </Button>
      </div>
      <p className="text-xs text-muted-foreground" role="status">
        {status}
      </p>
    </div>
  );
}
export function OraclePromptSettings() {
  const rows = useLiveQuery(() => promptDB.prompts.toArray(), []);
  return (
    <Card>
      <CardContent className="space-y-4">
        <h2 className="font-semibold">Prompts dos oráculos</h2>
        <p className="text-sm text-muted-foreground">
          Instruções adicionais enviadas à IA durante a geração. Não inclua segredos ou dados
          pessoais. As diretrizes fundamentais permanecem ativas.
        </p>
        {rows &&
          (['astro', 'faith'] as const).map((feature) => (
            <Editor
              key={feature}
              feature={feature}
              initial={rows.find((row) => row.feature === feature)?.text ?? ''}
            />
          ))}
      </CardContent>
    </Card>
  );
}
