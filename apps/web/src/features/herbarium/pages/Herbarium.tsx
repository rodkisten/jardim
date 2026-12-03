import { SurfacePanels } from '../../../components/SurfacePanels';
import { BookMarked } from 'lucide-react';
import { useHerbarium } from '../hooks/useHerbarium';
import { FragmentCapture } from '../components/FragmentCapture';
import { FragmentCollection } from '../components/FragmentCollection';
export function Herbarium() {
 const model = useHerbarium();
  return (
    <div className="space-y-5">
      <section className="jardim-section-hero" data-tone="faith">
        <BookMarked className="size-7" />
        <p className="jardim-eyebrow">Herbário</p>
        <h1 className="jardim-editorial text-3xl">Palavras que criam raízes.</h1>
        <p className="text-sm">Uma coleção de fragmentos que você escolheu guardar.</p>
      </section>
      <SurfacePanels
        surface="herbarium"
        labels={{ capture: 'Novo fragmento', collection: 'Coleção' }}
        panels={{
          capture: (
            <FragmentCapture model={model} />
          ),
          collection: (
            <FragmentCollection model={model} />
          ),
        }}
      />
    </div>
  );
}
