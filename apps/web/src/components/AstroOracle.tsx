import { AstroIcon } from './AstroIcon';
import { useModules } from '../hooks/useModules';
import { useState } from 'react';
import { useOracle } from '../hooks/useOracle';
import { OracleResponse } from './OracleResponse';
import { astroContext } from '../utils/astro-context';
import { useNavigate, useSearch } from '@tanstack/react-router';
import type { AstroProfile } from '../utils/astro-db';
export function AstroOracle({ instant, profile }: { instant: string; profile?: AstroProfile }) {
  const natalInstant =
    profile?.birthTime && profile.utcOffset
      ? profile.birthDate + 'T' + profile.birthTime + ':00' + profile.utcOffset
      : undefined;
  const { oracleEpoch } = useSearch({ from: '/astro' });
  const navigate = useNavigate({ from: '/astro' });
  const preferences = useModules();
  const [consent, setConsent] = useState(false);
  const result = useOracle<string>('astro', (value) => ({
    model: preferences.oracleModel,
    ...astroContext(value, natalInstant, profile?.latitude, profile?.longitude),
  }));
  if (!preferences.oracle || !preferences.oracleAstro) return null;
  return (
    <section className="astro-panel space-y-3 rounded-2xl border p-4">
      <h2 className="jardim-editorial flex items-center gap-2 text-xl">
        <AstroIcon name="mystical/oracle-book" size={48} /> Oráculo · IA
      </h2>
      <p className="text-sm">
        Reflexão simbólica sobre seu mapa natal e o céu do momento da consulta. Não é previsão nem
        análise científica.
      </p>
      <p className="text-xs text-muted-foreground">
        Modelo selecionado: {preferences.oracleModel === 'fast' ? 'Llama 3.1 8B' : 'Llama 3.3 70B'}
      </p>
      <p className="text-xs text-muted-foreground">
        {natalInstant
          ? 'Mapa natal pessoal disponível.'
          : 'Cadastre seu perfil com horário e offset UTC para incluir o mapa natal.'}
      </p>
      <div className="flex flex-wrap gap-2" aria-label="Momento da consulta">
        {(['now', 'selected'] as const).map((epoch) => (
          <button
            key={epoch}
            type="button"
            aria-pressed={(oracleEpoch ?? 'now') === epoch}
            className="rounded-lg border border-border px-3 py-2 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            onClick={() => {
              setConsent(false);
              result.reset();
              void navigate({
                search: (old) => ({ ...old, oracleEpoch: epoch === 'now' ? undefined : epoch }),
              });
            }}
          >
            {epoch === 'now' ? 'Agora' : 'Céu selecionado'}
          </button>
        ))}
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        Autorizo enviar as posições planetárias natais (quando disponíveis), do momento escolhido,
        aspectos calculados, casas e eixos aproximados, distribuição de elementos e modalidades, fase lunar, instruções personalizadas e horário da consulta à IA da
        Cloudflare. Não serão enviados nome, cidade, data de nascimento ou diário.
      </label>
      <button
        type="button"
        disabled={!consent || result.isPending}
        className="rounded-lg border border-violet-400/40 px-3 py-2 text-sm disabled:opacity-50"
        onClick={() => {
          if (consent) {
            result.mutate(oracleEpoch === 'selected' ? instant : new Date().toISOString());
            setConsent(false);
          }
        }}
      >
        {result.isPending ? 'Gerando…' : 'Gerar reflexão'}
      </button>
      {result.isPending && (
        <button
          type="button"
          onClick={result.cancel}
          className="rounded-lg border border-violet-400/40 px-3 py-2 text-sm"
        >
          Parar geração
        </button>
      )}
      <OracleResponse
        pending={result.isPending}
        data={result.data}
        error={result.isError}
        errorMessage={result.errorMessage}
        onClear={() => result.reset()}
      />
    </section>
  );
}
