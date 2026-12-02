import {
  Palette,
  LayoutGrid,
  Sparkles,
  Shield,
  Smartphone,
  ArrowLeft,
  ChevronRight,
} from 'lucide-react';
import { IntegrityCenter } from '../components/IntegrityCenter';
import { CloudSyncCenter } from '../components/CloudSyncCenter';
import { OraclePromptSettings } from '../components/OraclePromptSettings';
import { CulturalEnrichmentPanel } from '../components/CulturalEnrichmentPanel';
import { useInsightSettings, updateInsights } from '../hooks/useInsightSettings';
import { LayoutEditToggle } from '../components/LayoutEditToggle';
import { InsightSettingsPanel } from '../components/InsightSettingsPanel';
import { ModuleSettings } from '../components/ModuleSettings';
import { OfflineSettings } from '../components/OfflineSettings';
import { ThemePicker } from '../components/ThemePicker';
import { Button, Card, CardContent } from '@rodkisten/girassol/react';
import { Devices } from '../components/Devices';
import { Link, useSearch } from '@tanstack/react-router';
const categories = [
  { id: 'appearance', title: 'Aparência', description: 'Tema e cor primária', icon: Palette },
  { id: 'organization', title: 'Organização', description: 'Layout e módulos', icon: LayoutGrid },
  {
    id: 'intelligence',
    title: 'Inteligência e cultura',
    description: 'Insights, Sentio e enriquecimento',
    icon: Sparkles,
  },
  {
    id: 'device',
    title: 'Dispositivo e armazenamento',
    description: 'Offline e dispositivos',
    icon: Smartphone,
  },
  {
    id: 'privacy',
    title: 'Conta e privacidade',
    description: 'Integrações, backup e sincronização',
    icon: Shield,
  },
] as const;
export function SettingsPage() {
  const settings = useInsightSettings();
  const { section } = useSearch({ from: '/settings' });
  const active = categories.find((item) => item.id === section);
  return (
    <section className="mx-auto max-w-2xl space-y-6 pb-8">
      <header className="space-y-2">
        {active && (
          <Link
            to="/settings"
            search={{}}
            className="inline-flex items-center gap-2 text-sm text-primary"
          >
            <ArrowLeft className="size-4" /> Configurações
          </Link>
        )}
        <p className="jardim-eyebrow">Seu espaço, suas escolhas</p>
        <h1 className="jardim-editorial text-3xl">{active?.title ?? 'Configurações'}</h1>
      </header>
      {!active ? (
        <nav
          aria-label="Categorias de configurações"
          className="divide-y divide-border rounded-2xl border border-border bg-card px-4"
        >
          {categories.map(({ id, title, description, icon: Icon }) => (
            <Link
              key={id}
              to="/settings"
              search={{ section: id }}
              className="flex min-h-20 items-center gap-3 py-4"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{title}</span>
                <span className="block text-sm text-muted-foreground">{description}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </nav>
      ) : null}
      {active?.id === 'appearance' && (
        <div className="space-y-4">
          <ThemePicker />
        </div>
      )}
      {active?.id === 'organization' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-3">
              <h2 className="font-semibold">Layout Studio</h2>
              <p className="text-sm text-muted-foreground">
                Ative a edição compartilhada entre Home e Insights. A ordem é salva ao soltar.
              </p>
              <LayoutEditToggle />
              <div className="flex flex-wrap gap-3 text-sm">
                <Link to="/" className="text-primary">
                  Home
                </Link>
                <Link to="/insights" className="text-primary">
                  Insights
                </Link>
              </div>
            </CardContent>
          </Card>
          <ModuleSettings />
        </div>
      )}
      {active?.id === 'intelligence' && (
        <div className="space-y-4">
          <OraclePromptSettings />
          <InsightSettingsPanel />
          <CulturalEnrichmentPanel />
          <Card>
            <CardContent className="space-y-3">
              <h2 className="font-semibold">Sentio · Sentimentos</h2>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={settings.sentioAutomatic}
                  onChange={(event) =>
                    updateInsights({ ...settings, sentioAutomatic: event.target.checked })
                  }
                />
                Analisar automaticamente neste dispositivo
              </label>
              <p className="text-xs text-muted-foreground">
                Análise lexical local, sem envio de notas. Sugestões não são sentimentos
                confirmados.
              </p>
            </CardContent>
          </Card>
        </div>
      )}
      {active?.id === 'device' && (
        <div className="space-y-4">
          <IntegrityCenter />
          <OfflineSettings />
          <Devices />
        </div>
      )}
      {active?.id === 'privacy' && (
        <div className="space-y-4">
          <CloudSyncCenter />
          <Card>
            <CardContent className="space-y-3">
              <h2 className="font-semibold">Conta</h2>
              <p className="text-sm text-muted-foreground">
                A sessão é gerenciada pelo servidor. Sair não apaga as memórias armazenadas neste
                dispositivo.
              </p>
              <form method="post" action="/auth/logout">
                <Button type="submit" variant="outline">
                  Sair da conta
                </Button>
              </form>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <Link to="/integrations" className="text-primary">
                Integrações externas
              </Link>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-3">
              <h2 className="font-semibold">Dados e sincronização</h2>
              <Link to="/vault" className="block text-primary">
                Cofre e backup criptografado
              </Link>
              <Link className="text-sm text-primary underline" to="/conflicts">
                Revisar conflitos
              </Link>
            </CardContent>
          </Card>
        </div>
      )}
    </section>
  );
}
