import { SkyChart } from '../../../components/SkyChart';
export function AstroSkyPanel({ instant }: { instant: string }) {
  return (
    <section className="astro-panel space-y-3">
      <h2 className="jardim-editorial text-xl">Céu selecionado</h2>
      <SkyChart instant={instant} />
    </section>
  );
}
