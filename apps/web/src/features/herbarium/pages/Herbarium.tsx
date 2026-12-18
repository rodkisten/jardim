import { GardenPageHeader } from "@rodkisten/girassol/react"
import { SurfacePanels } from "../../../components/SurfacePanels"

import { useHerbarium } from "../hooks/useHerbarium"
import { FragmentCapture } from "../components/FragmentCapture"
import { FragmentCollection } from "../components/FragmentCollection"
export function Herbarium() {
  const model = useHerbarium()
  return (
    <div className="space-y-5">
      <GardenPageHeader
        title="Herbário"
        category="Palavras que criam raízes"
        description="Uma coleção de fragmentos que você escolheu guardar."
      />
      <SurfacePanels
        surface="herbarium"
        labels={{ capture: "Novo fragmento", collection: "Coleção" }}
        panels={{
          capture: <FragmentCapture model={model} />,
          collection: <FragmentCollection model={model} />,
        }}
      />
    </div>
  )
}
