import { GardenPageHeader } from "@rodkisten/girassol/react"
import { Button, Card, CardContent, Input } from "@rodkisten/girassol/react"
import { MemoryList } from "../../../features/timeline/components/MemoryList"
import { useCapsulesPage } from "../hooks/useCapsulesPage"
export function Capsules() {
  const {
    state,
    saved,
    error,
    busy,
    month,
    selected,
    setMonth,
    setSelected,
    memories,
    create,
  } = useCapsulesPage()
  return (
    <section className="space-y-4">
      <GardenPageHeader
        title="Cápsulas"
        category="Memórias do tempo"
        description="Guarde um pedaço de cada era."
      />
      <Card>
        <CardContent className="space-y-3">
          <label className="block text-sm">
            Mês
            <Input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </label>
          <p className="text-3xl font-semibold text-primary">
            {memories.length}
          </p>
          <p className="text-sm text-muted-foreground">Memórias neste mês</p>
          <Button
            disabled={
              busy ||
              state.loading ||
              !!state.error ||
              !memories.length ||
              memories.length > 500
            }
            onClick={() => void create()}
          >
            Criar cápsula
          </Button>
          {memories.length > 500 && (
            <p>O limite atual é de 500 memórias por cápsula.</p>
          )}
        </CardContent>
      </Card>
      {error && <p role="alert">{error}</p>}
      <h2 className="font-semibold">Suas cápsulas</h2>
      {saved.map((capsule) => (
        <button
          type="button"
          key={capsule.id}
          onClick={() => setSelected(capsule)}
          className="block w-full rounded-xl border border-border p-3 text-left"
        >
          <strong>{capsule.title}</strong>
          <p className="text-sm text-muted-foreground">
            {capsule.memories.length} memórias
          </p>
        </button>
      ))}
      {selected && (
        <div className="space-y-3">
          <h2 className="text-xl font-semibold">{selected.title}</h2>
          <MemoryList
            memories={selected.memories}
            loading={false}
            error={null}
          />
        </div>
      )}
    </section>
  )
}
