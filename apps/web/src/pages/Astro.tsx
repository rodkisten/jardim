import { LayoutSortable, LayoutItem } from '../components/LayoutSortable';
import { LayoutEditToggle } from '../components/LayoutEditToggle';
import { useLayoutEditing } from '../hooks/useLayoutEditing';
import { useSurfaceLayout, reorderSurface } from '../hooks/useSurfaceLayout';
import { AstroIcon } from '../components/AstroIcon';
import { AstroOracle } from '../components/AstroOracle';
import { LunarCalendar } from '../components/LunarCalendar';
import { AstroCompare } from '../components/AstroCompare';
import { AstroCityPicker } from '../components/AstroCityPicker';
import { historicalOffsets } from '../utils/astro-geography';
import { CelestialLibrary } from '../components/CelestialLibrary';
import { SkyChart } from '../components/SkyChart';
import { useEffect, useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import './astro-observatory.css';
import { Sun, Users, Orbit, MoonStar, GitCompare, Sparkles, UserRound, Library } from 'lucide-react';
import { astroDB, useAstroProfiles, type AstroProfile } from '../utils/astro-db';
const empty = {
  name: '',
  birthDate: '',
  birthTime: '',
  city: '',
  latitude: '',
  longitude: '',
  utcOffset: '',
  timezone: '',
  self: false,
};
export function Astro() {
  const { profiles, loading, error } = useAstroProfiles();
  const [form, setForm] = useState(empty),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  const {
    date = new Date().toISOString().slice(0, 10),
    time: skyTime = '12:00',
    profile: editing,
    view,
    chart,
  } = useSearch({ from: '/astro' });
  const navigate = useNavigate({ from: '/astro' });
  const setDate = (value: string) =>
    void navigate({ search: (old) => ({ ...old, date: value || undefined }) });
  const setSkyTime = (value: string) =>
    void navigate({ search: (old) => ({ ...old, time: value || undefined }), replace: true });
  const selectedProfile = profiles.find((p) => p.id === editing);
  const setEditing = (id: string | null) =>
    void navigate({
      search: (old) => ({ ...old, profile: id ?? undefined, view: id ? 'profile' : 'maps' }),
    });
  useEffect(() => {
    if (!editing) {
      setForm(empty);
      return;
    }
    if (!selectedProfile) return;
    const p = selectedProfile;
    setForm({
      ...p,
      timezone: p.timezone ?? '',
      latitude: p.latitude === null ? '' : String(p.latitude),
      longitude: p.longitude === null ? '' : String(p.longitude),
    });
  }, [editing, selectedProfile]);
  function edit(p: AstroProfile) {
    setEditing(p.id);
  }
  async function save() {
    setBusy(true);
    setMessage('');
    try {
      const lat = form.latitude === '' ? null : Number(form.latitude),
        lon = form.longitude === '' ? null : Number(form.longitude);
      if (
        !form.name.trim() ||
        !form.birthDate ||
        !form.city.trim() ||
        (lat !== null && (!Number.isFinite(lat) || Math.abs(lat) > 90)) ||
        (lon !== null && (!Number.isFinite(lon) || Math.abs(lon) > 180)) ||
        (lat === null) !== (lon === null) ||
        (form.utcOffset && !/^[+-](?:0[0-9]|1[0-3]):[0-5][0-9]$|^[+-]14:00$/.test(form.utcOffset))
      )
        throw Error('Confira os dados e o offset UTC.');
      const candidates = historicalOffsets(form.birthDate, form.birthTime, form.timezone);
      const utcOffset = form.utcOffset || (candidates.length === 1 ? candidates[0] : '');
      const id = editing ?? crypto.randomUUID();
      await astroDB.transaction('rw', astroDB.profiles, async () => {
        if (form.self) await astroDB.profiles.toCollection().modify({ self: false });
        await astroDB.profiles.put({
          id,
          name: form.name.trim(),
          birthDate: form.birthDate,
          birthTime: form.birthTime,
          city: form.city.trim(),
          latitude: lat,
          longitude: lon,
          utcOffset,
          timezone: form.timezone,
          self: form.self,
        });
      });
      setEditing(null);
      setForm(empty);
      setMessage('Perfil guardado localmente.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Não foi possível guardar.');
    } finally {
      setBusy(false);
    }
  }
  const offsets = historicalOffsets(form.birthDate, form.birthTime, form.timezone);
  const input = 'w-full rounded-lg border p-3 text-base';
  const button = 'min-h-11 rounded-lg border border-border px-3 py-2 text-sm';
  const layoutEditing = useLayoutEditing();
  const order = useSurfaceLayout('astro');
  const [layoutError, setLayoutError] = useState('');
  const panels = {
    sky: (
      <section className="astro-panel space-y-3 rounded-3xl border p-5">
        <AstroIcon name="mystical/triple-moon" size={72} fallback="☾" />
        <p className="jardim-eyebrow">Astro</p>
        <h2 className="jardim-editorial text-2xl">Entre o céu e a terra.</h2>
        <p className="text-sm">Seu espaço de contemplação celeste.</p>
        <SkyChart instant={date + 'T' + skyTime + ':00Z'} />
      </section>
    ),
    date: (
      <section className="astro-panel space-y-3 rounded-2xl border p-4">
        <h2 className="flex items-center gap-2 jardim-editorial text-xl">
          <Orbit className="size-5" /> Céu por data
        </h2>
        <input
          aria-label="Data do céu"
          type="date"
          className={input}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <input
          aria-label="Horário UTC do céu"
          type="time"
          className={input}
          value={skyTime}
          onChange={(e) => setSkyTime(e.target.value)}
        />
        <p className="text-sm">
          Posições geocêntricas tropicais no horário UTC selecionado. Calculadas localmente.
        </p>
      </section>
    ),
    profile: (
      <section className="astro-panel space-y-3 rounded-2xl border p-4">
        <h2 className="flex items-center gap-2 jardim-editorial text-xl">
          <Users className="size-5" /> {editing ? 'Editar perfil' : 'Novo perfil astral'}
        </h2>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <AstroCityPicker
            onSelect={(city) =>
              setForm((old) => ({
                ...old,
                city: city.label,
                latitude: String(city.latitude),
                longitude: String(city.longitude),
                timezone: city.timezone,
                utcOffset: '',
              }))
            }
          />
          {(
            [
              { key: 'name', label: 'Nome', type: 'text', required: true },
              { key: 'birthDate', label: 'Data de nascimento', type: 'date', required: true },
              { key: 'birthTime', label: 'Horário (opcional)', type: 'time', required: false },
              { key: 'city', label: 'Cidade de nascimento', type: 'text', required: true },
              { key: 'latitude', label: 'Latitude (opcional)', type: 'text', required: false },
              { key: 'longitude', label: 'Longitude (opcional)', type: 'text', required: false },
              {
                key: 'timezone',
                label: 'Fuso IANA (ex. America/Sao_Paulo)',
                type: 'text',
                required: false,
              },
              {
                key: 'utcOffset',
                label: 'Offset UTC histórico, ex. -03:00',
                type: 'text',
                required: false,
              },
            ] as const
          ).map((f) => (
            <label key={f.key} className="block text-sm">
              {f.label}
              <input
                className={input}
                type={f.type}
                required={f.required}
                value={form[f.key]}
                onChange={(e) =>
                  setForm((old) => ({
                    ...old,
                    [f.key]: e.target.value,
                    ...(['birthDate', 'birthTime', 'timezone', 'city'].includes(f.key)
                      ? { utcOffset: '' }
                      : {}),
                    ...(f.key === 'city' ? { latitude: '', longitude: '', timezone: '' } : {}),
                  }))
                }
              />
            </label>
          ))}
          {form.timezone && form.birthDate && form.birthTime && (
            <div className="space-y-2 text-xs">
              {offsets.length ? (
                offsets.map((offset) => (
                  <button
                    key={offset}
                    type="button"
                    className={button}
                    onClick={() => setForm((old) => ({ ...old, utcOffset: offset }))}
                  >
                    Usar UTC{offset}
                  </button>
                ))
              ) : (
                <p>Horário inexistente ou fuso inválido. Confira os dados.</p>
              )}
              {offsets.length > 1 && <p>Horário ambíguo: escolha o offset correto.</p>}
            </div>
          )}
          <label className="flex gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.self}
              onChange={(e) => setForm((old) => ({ ...old, self: e.target.checked }))}
            />{' '}
            Meu perfil
          </label>
          <button
            className={button}
            disabled={busy || (!!editing && !selectedProfile)}
            type="submit"
          >
            Guardar perfil
          </button>
          {editing && (
            <button
              className={button}
              type="button"
              onClick={() => {
                setEditing(null);
                setForm(empty);
              }}
            >
              Cancelar
            </button>
          )}
        </form>
        <p role="status" className="text-xs">
          {message}
        </p>
        <p className="text-xs">
          Perfis locais, não criptografados pelo Jardim. A busca externa envia somente o texto da
          cidade. Cadastre outras pessoas com consentimento.
        </p>
      </section>
    ),
    oracle: (
      <AstroOracle
        key={date + skyTime}
        instant={date + 'T' + skyTime + ':00Z'}
        profile={profiles.find((p) => p.self)}
      />
    ),
    lunar: <LunarCalendar date={date} onSelect={setDate} />,
    compare: <AstroCompare profiles={profiles} instant={date + 'T' + skyTime + ':00Z'} />,
    maps: (
      <section className="space-y-3">
        <h2 className="jardim-editorial text-xl">Seus mapas</h2>
        {loading ? (
          <p>Carregando…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : (
          profiles.map((p) => (
            <article key={p.id} className="astro-panel space-y-2 rounded-2xl border p-4">
              <h3 className="flex gap-2">
                <Sun className="size-5" />
                {p.name}
                {p.self ? ' · Meu perfil' : ''}
              </h3>
              <p className="text-sm">
                {p.birthDate} · {p.birthTime || 'Horário desconhecido'} · {p.city}
              </p>
              {p.birthTime && p.utcOffset ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    className={button}
                    aria-expanded={chart === p.id}
                    onClick={() =>
                      void navigate({
                        search: (old) => ({ ...old, chart: chart === p.id ? undefined : p.id, atlasKind:undefined, atlasLabel:undefined }),
                      })
                    }
                  >
                    Posições natais
                  </button>
                  {chart === p.id && (
                    <SkyChart
                      instant={p.birthDate + 'T' + p.birthTime + ':00' + p.utcOffset}
                      natal
                      latitude={p.latitude}
                      longitude={p.longitude}
                    />
                  )}
                </div>
              ) : (
                <p className="text-xs">
                  Informe horário e offset UTC para calcular as posições natais.
                </p>
              )}
              <div className="flex gap-2">
                <button type="button" className={button} onClick={() => edit(p)}>
                  Editar
                </button>
                <button
                  type="button"
                  className={button}
                  onClick={() => {
                    if (confirm('Excluir perfil local?'))
                      void astroDB.profiles
                        .delete(p.id)
                        .catch(() => setMessage('Não foi possível excluir.'));
                  }}
                >
                  Excluir
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    ),
  };
  const labels = {
    sky: 'Mapa do céu',
    date: 'Céu por data',
    profile: 'Perfil astral',
    oracle: 'Oráculo',
    lunar: 'Calendário lunar',
    compare: 'Comparação',
    maps: 'Seus mapas',
  };
  return (
    <div className="space-y-4" data-tone="astro">
      <header className="astro-observatory">
        <div className="astro-orbits" aria-hidden="true"><span/><span/><span/><span/></div>
        <div className="relative space-y-2">
          <p className="jardim-eyebrow text-primary">Jardim Astro · Observatório</p>
          <h1 className="jardim-editorial text-3xl sm:text-4xl">O céu dentro de você.</h1>
          <p className="max-w-xs text-sm text-muted-foreground">Mapas, ciclos e tradições simbólicas para explorar seu universo interior.</p>
          {profiles.some(p => p.self) && <button type="button" className="astro-quick-link" onClick={() => void navigate({search: old => ({...old, view: 'maps', chart: profiles.find(p => p.self)?.id})})}><Sun aria-hidden="true" className="size-4"/> Meu mapa natal</button>}
        </div>
      </header>
      <nav aria-label="Seções do Astro" className="astro-section-nav">
        {([
          {id: undefined, label: 'Visão geral', icon: Orbit},
          {id: 'sky', label: 'Céu', icon: Sun},
          {id: 'maps', label: 'Mapas', icon: Users},
          {id: 'lunar', label: 'Lua', icon: MoonStar},
          {id: 'compare', label: 'Comparar', icon: GitCompare},
          {id: 'oracle', label: 'Oráculo', icon: Sparkles},
          {id: 'library', label: 'Biblioteca', icon: Library},
          {id: 'profile', label: 'Perfis', icon: UserRound},
        ] as const).map(({id,label,icon: Icon}) => (
          <button key={label} type="button" aria-pressed={view === id} className="astro-section-link" onClick={() => void navigate({search: old => ({...old,view:id,atlasKind:undefined,atlasLabel:undefined})})}>
            <Icon aria-hidden="true" className="size-5"/><span>{label}</span>
          </button>
        ))}
      </nav>
      <LayoutEditToggle />
      {layoutError && <p role="alert">{layoutError}</p>}
      {view==='library'&&!layoutEditing&&<CelestialLibrary/>}
      <LayoutSortable
        order={order}
        onChange={(next) => {
          try {
            reorderSurface('astro', next);
            setLayoutError('');
          } catch {
            setLayoutError('Não foi possível salvar o layout.');
          }
        }}
      >
        {order
          .filter(
            (id) => layoutEditing || (!view && ['sky', 'date', 'maps', 'lunar'].includes(id)) || id === view || (view === 'sky' && id === 'date'),
          )
          .map((id) => (
            <LayoutItem key={id} id={id} label={labels[id]} enabled={layoutEditing}>
              {panels[id]}
            </LayoutItem>
          ))}
      </LayoutSortable>
    </div>
  );
}
