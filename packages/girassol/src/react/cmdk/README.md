# Command Menu (`cmdk`)

Componente de Command Menu / Paleta de Comandos acessível (WAI-ARIA `combobox` + `listbox`), rápido e sem opinião de estilo, construído para **React 19** e **Radix UI**.

---

## Características

- **Zero Layout Thrashing:** Ordenação visual via CSS `order` em containers Flexbox, preservando a árvore do React sem mutação imperativa de DOM (`appendChild`).
- **Scoring Fuzzy Otimizado:** Memoização em `Float64Array` plano (zero pressão no Garbage Collector), normalização Unicode NFD (suporte nativo a acentos e diacríticos) e cache pré-normalizado dos itens.
- **Acessibilidade Completa:** Navegação por teclado (`ArrowUp`, `ArrowDown`, `Home`, `End`, `Enter`), atalhos Vim (`Ctrl+N/J/P/K`), salto entre grupos (`Alt+ArrowUp/Down`), suporte a IME (CJK) e atributos ARIA completos.
- **Composição Flexível:** Suporte a `asChild` via `@radix-ui/react-slot` e data-attributes (`[cmdk-*]`) para estilização com Tailwind CSS, CSS Modules ou CSS puro.

---

## Instalação e Dependências

```bash
npm install @radix-ui/react-dialog @radix-ui/react-primitive @radix-ui/react-slot @radix-ui/react-id @radix-ui/react-compose-refs
```

Certifique-se de manter `cmdk.tsx` e `command-score.ts` no mesmo diretório.

---

## Uso Básico

```tsx
import { Command } from './cmdk'

export function CommandMenu() {
  return (
    <Command label="Menu de Comandos">
      <Command.Input placeholder="Digite um comando ou busque..." />
      <Command.List>
        <Command.Empty>Nenhum resultado encontrado.</Command.Empty>

        <Command.Group heading="Sugestões">
          <Command.Item onSelect={(value) => console.log('Selecionado:', value)}>
            Calendário
          </Command.Item>
          <Command.Item keywords={['emoji', 'buscar']} onSelect={() => {}}>
            Pesquisar Emoji
          </Command.Item>
          <Command.Item disabled>Calculadora (Indisponível)</Command.Item>
        </Command.Group>

        <Command.Separator />

        <Command.Group heading="Configurações">
          <Command.Item value="perfil" onSelect={() => {}}>
            Perfil
          </Command.Item>
          <Command.Item value="faturamento" onSelect={() => {}}>
            Faturamento
          </Command.Item>
        </Command.Group>
      </Command.List>
    </Command>
  )
}
```

---

## Referência da API

Todos os componentes podem ser importados via namespace (`Command.Input`) ou individualmente (`CommandInput`).

### `<Command>` (`CommandRoot`)

Container raiz que gerencia o estado, a filtragem e os eventos de teclado.

| Prop | Tipo | Padrão | Descrição |
| :--- | :--- | :--- | :--- |
| `label` | `string` | — | Rótulo acessível (`<label>` oculto visualmente) associado ao input. |
| `shouldFilter` | `boolean` | `true` | Quando `false`, desativa a filtragem e ordenação automáticas (ideal para busca no servidor). |
| `filter` | `(value: string, search: string, keywords?: string[]) => number` | `defaultFilter` | Função customizada de pontuação. Deve retornar entre `0` (oculto) e `1` (melhor match). |
| `defaultValue` | `string` | — | Valor do item inicialmente selecionado (modo não-controlado). |
| `value` | `string` | — | Valor do item selecionado atualmente (modo controlado). |
| `onValueChange` | `(value: string) => void` | — | Disparado quando o item selecionado muda. |
| `loop` | `boolean` | `false` | Permite circular do último item para o primeiro (e vice-versa) com as setas. |
| `disablePointerSelection` | `boolean` | `false` | Impede que mover o mouse (`onPointerMove`) altere o item selecionado. |
| `vimBindings` | `boolean` | `true` | Habilita atalhos `Ctrl+N`, `Ctrl+J` (próximo) e `Ctrl+P`, `Ctrl+K` (anterior). |
| `asChild` | `boolean` | `false` | Mescla props no elemento filho imediato. |

---

### `<Command.Dialog>` (`CommandDialog`)

Renderiza o `<Command>` dentro de um modal acessível usando `@radix-ui/react-dialog`. Aceita todas as props de `<Command>` e `RadixDialog.DialogProps`.

| Prop | Tipo | Padrão | Descrição |
| :--- | :--- | :--- | :--- |
| `open` | `boolean` | — | Estado controlado de abertura do modal. |
| `onOpenChange` | `(open: boolean) => void` | — | Callback disparado ao abrir ou fechar o modal. |
| `overlayClassName` | `string` | — | Classe CSS aplicada ao backdrop (`[cmdk-overlay]`). |
| `contentClassName` | `string` | — | Classe CSS aplicada ao container do dialog (`[cmdk-dialog]`). |
| `container` | `HTMLElement` | `document.body` | Elemento alvo do Portal do Radix Dialog. |

---

### `<Command.Input>` (`CommandInput`)

Campo de busca com `role="combobox"` ligado automaticamente à lista e ao item ativo via `aria-activedescendant`.

| Prop | Tipo | Padrão | Descrição |
| :--- | :--- | :--- | :--- |
| `value` | `string` | — | Texto de busca (modo controlado). |
| `onValueChange` | `(search: string) => void` | — | Disparado a cada alteração no texto de busca. |
| *...props* | `ComponentPropsWithRef<'input'>` | — | Demais atributos HTML de `<input>` (`placeholder`, `autoFocus`, etc.). |

---

### `<Command.List>` (`CommandList`)

Container scrollável (`role="listbox"`) que envolve itens, grupos e separadores. Expõe automaticamente a variável CSS `--cmdk-list-height` observada via `ResizeObserver`.

| Prop | Tipo | Padrão | Descrição |
| :--- | :--- | :--- | :--- |
| `label` | `string` | `'Suggestions'` | `aria-label` acessível da lista de sugestões. |
| `asChild` | `boolean` | `false` | Mescla props no elemento filho imediato. |

---

### `<Command.Item>` (`CommandItem`)

Opção selecionável (`role="option"`).

| Prop | Tipo | Padrão | Descrição |
| :--- | :--- | :--- | :--- |
| `value` | `string` | *inferido* | Identificador único usado no filtro e seleção. Se omitido, é extraído de `children` ou `textContent`. **Obrigatório se o conteúdo textual mudar dinamicamente.** |
| `keywords` | `string[]` | — | Termos extras/sinônimos considerados pelo algoritmo de busca. |
| `onSelect` | `(value: string) => void` | — | Executado ao clicar ou pressionar `Enter` com o item selecionado. |
| `disabled` | `boolean` | `false` | Desabilita interação, seleção e navegação por teclado neste item. |
| `forceMount` | `boolean` | `false` | Mantém o item sempre visível, ignorando a filtragem. |
| `asChild` | `boolean` | `false` | Mescla props no elemento filho imediato. |

---

### `<Command.Group>` (`CommandGroup`)

Agrupa itens relacionados sob um cabeçalho opcional. O grupo é ocultado automaticamente quando nenhum de seus itens corresponde à busca (exceto se `forceMount` estiver ativo).

| Prop | Tipo | Padrão | Descrição |
| :--- | :--- | :--- | :--- |
| `heading` | `React.ReactNode` | — | Título visual do grupo (`[cmdk-group-heading]`). |
| `value` | `string` | *inferido* | Identificador único do grupo (recomendado quando `heading` não é string). |
| `forceMount` | `boolean` | `false` | Mantém o grupo sempre visível, ignorando a filtragem. |
| `asChild` | `boolean` | `false` | Mescla props no elemento filho imediato. |

---

### `<Command.Separator>` (`CommandSeparator`)

Divisor visual (`role="separator"`). Por padrão, fica oculto durante uma busca ativa para evitar linhas soltas entre resultados filtrados.

| Prop | Tipo | Padrão | Descrição |
| :--- | :--- | :--- | :--- |
| `alwaysRender` | `boolean` | `false` | Mantém o separador visível mesmo quando há texto no campo de busca. |

---

### `<Command.Empty>` (`CommandEmpty`)

Renderizado automaticamente apenas quando `filtered.count === 0`.

| Prop | Tipo | Padrão | Descrição |
| :--- | :--- | :--- | :--- |
| `children` | `React.ReactNode` | — | Mensagem ou elemento exibido quando não há resultados. |

---

### `<Command.Loading>` (`CommandLoading`)

Indicador de progresso acessível (`role="progressbar"`). Deve ser renderizado condicionalmente pelo consumidor durante carregamentos assíncronos.

| Prop | Tipo | Padrão | Descrição |
| :--- | :--- | :--- | :--- |
| `progress` | `number` | — | Porcentagem estimada de progresso (`0` a `100`). |
| `label` | `string` | `'Loading...'` | `aria-label` acessível da barra de progresso. |

---

### Hook `useCommandState`

Permite ler fatias reativas do estado interno do `Command` a partir de qualquer componente filho, com memoização automática compatível com React 19 (`useSyncExternalStore`).

```tsx
import { useCommandState } from './cmdk'

function SearchStats() {
  const search = useCommandState((state) => state.search)
  const count = useCommandState((state) => state.filtered.count)

  if (!search) return null
  return <span>{count} resultados para "{search}"</span>
}
```

**Estrutura do `State`:**
```ts
type State = {
  search: string
  value: string
  selectedItemId?: string
  filtered: {
    count: number
    items: Map<string, number>
    groups: Set<string>
    itemOrder: Map<string, number>
    groupOrder: Map<string, number>
  }
}
```

---

### Funções Utilitárias (`command-score.ts`)

| Export | Assinatura | Descrição |
| :--- | :--- | :--- |
| `commandScore` | `(str: string, abbr: string, aliases?: readonly string[]) => number` | Calcula pontuação fuzzy entre `0` e `1` com suporte a acentos, saltos de palavra e transposições. |
| `prepareScoreTarget` | `(value: string, aliases?: readonly string[]) => PreparedScoreTarget` | Pré-normaliza um alvo de busca uma única vez para reuso em loops. |
| `prepareScoreQuery` | `(search: string) => PreparedScoreQuery` | Pré-normaliza o termo digitado uma única vez por keystroke. |
| `scorePrepared` | `(target: PreparedScoreTarget, query: PreparedScoreQuery) => number` | Executa o algoritmo fuzzy sobre estruturas já normalizadas. |

---

## Estilização e Data Attributes

Cada subcomponente expõe atributos `data-*` e `[cmdk-*]` para estilização sem necessidade de classes extras:

| Seletor | Elemento |
| :--- | :--- |
| `[cmdk-root]` | Container principal `<Command>` |
| `[cmdk-dialog]` | Conteúdo do modal `<Command.Dialog>` |
| `[cmdk-overlay]` | Backdrop do modal `<Command.Dialog>` |
| `[cmdk-input]` | Campo de texto `<Command.Input>` |
| `[cmdk-list]` | Container scrollável `<Command.List>` |
| `[cmdk-list-sizer]` | Wrapper interno medido pelo `ResizeObserver` |
| `[cmdk-item]` | Item individual `<Command.Item>` |
| `[cmdk-item][data-selected="true"]` | Item atualmente focado/selecionado |
| `[cmdk-item][data-disabled="true"]` | Item desabilitado |
| `[cmdk-group]` | Container de grupo `<Command.Group>` |
| `[cmdk-group-heading]` | Cabeçalho do grupo |
| `[cmdk-group-items]` | Lista interna dos itens do grupo |
| `[cmdk-separator]` | Separador `<Command.Separator>` |
| `[cmdk-empty]` | Estado vazio `<Command.Empty>` |
| `[cmdk-loading]` | Indicador de carregamento `<Command.Loading>` |

### Variáveis CSS

- `--cmdk-list-height`: Atualizada automaticamente em `<Command.List>` com a altura exata do conteúdo interno, permitindo transições suaves de altura:

```css
[cmdk-list] {
  height: var(--cmdk-list-height);
  max-height: 400px;
  overflow: auto;
  transition: height 120ms ease;
}
```

> **Nota sobre layout:** `[cmdk-list-sizer]` e `[cmdk-group-items]` usam `display: flex; flex-direction: column` para aplicar a ordenação via propriedade CSS `order`. Caso sobrescreva o `display` desses seletores no seu CSS, utilize `flex` ou `grid` para manter a ordenação por relevância funcionando.

---

## Atalhos de Teclado

| Tecla | Ação |
| :--- | :--- |
| `ArrowDown` / `Ctrl+N` / `Ctrl+J` | Seleciona o próximo item válido |
| `ArrowUp` / `Ctrl+P` / `Ctrl+K` | Seleciona o item válido anterior |
| `Alt + ArrowDown` | Pula para o primeiro item do próximo grupo |
| `Alt + ArrowUp` | Pula para o primeiro item do grupo anterior |
| `Home` / `Meta + ArrowUp` | Seleciona o primeiro item da lista |
| `End` / `Meta + ArrowDown` | Seleciona o último item da lista |
| `Enter` | Dispara `onSelect` no item atualmente selecionado |

---

## Receitas e Casos de Uso Avançados

### 1. Modal Global (`Cmd+K` / `Ctrl+K`)

```tsx
import * as React from 'react'
import { Command } from './cmdk'

export function GlobalCommandDialog() {
  const [open, setOpen] = React.useState(false)

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <Command.Dialog open={open} onOpenChange={setOpen} label="Menu Global" loop>
      <Command.Input placeholder="O que você precisa?" />
      <Command.List>
        <Command.Empty>Nenhum comando encontrado.</Command.Empty>
        <Command.Item
          onSelect={() => {
            setOpen(false)
            // executar ação
          }}
        >
          Criar Novo Projeto
        </Command.Item>
      </Command.List>
    </Command.Dialog>
  )
}
```

### 2. Busca Assíncrona / Server-Side (`shouldFilter={false}`)

Desative a filtragem local quando os resultados vierem de uma API externa:

```tsx
import * as React from 'react'
import { Command } from './cmdk'

export function AsyncCommandMenu() {
  const [search, setSearch] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [items, setItems] = React.useState<Array<{ id: string; title: string }>>([])

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)

    fetch(`/api/search?q=${encodeURIComponent(search)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setItems(data)
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [search])

  return (
    <Command shouldFilter={false}>
      <Command.Input value={search} onValueChange={setSearch} placeholder="Buscar na API..." />
      <Command.List>
        {loading && <Command.Loading>Buscando resultados...</Command.Loading>}
        {!loading && items.length === 0 && <Command.Empty>Nenhum registro encontrado.</Command.Empty>}
        {items.map((item) => (
          <Command.Item key={item.id} value={item.id} onSelect={() => console.log(item)}>
            {item.title}
          </Command.Item>
        ))}
      </Command.List>
    </Command>
  )
}
```

### 3. Navegação Aninhada / Sub-páginas (`Backspace` para voltar)

```tsx
import * as React from 'react'
import { Command } from './cmdk'

export function NestedPagesCommand() {
  const [search, setSearch] = React.useState('')
  const [pages, setPages] = React.useState<string[]>([])
  const activePage = pages[pages.length - 1]

  return (
    <Command
      onKeyDown={(e) => {
        // Volta para a página anterior ao pressionar Backspace com o input vazio
        if (e.key === 'Backspace' && !search && pages.length > 0) {
          e.preventDefault()
          setPages((prev) => prev.slice(0, -1))
        }
      }}
    >
      <Command.Input value={search} onValueChange={setSearch} placeholder="Navegar..." />
      <Command.List>
        <Command.Empty>Nada encontrado.</Command.Empty>

        {!activePage && (
          <>
            <Command.Item
              onSelect={() => {
                setPages([...pages, 'projetos'])
                setSearch('')
              }}
            >
              Buscar Projetos...
            </Command.Item>
            <Command.Item onSelect={() => console.log('Abrir documentação')}>
              Abrir Documentação
            </Command.Item>
          </>
        )}

        {activePage === 'projetos' && (
          <>
            <Command.Item onSelect={() => console.log('Projeto Alpha')}>Projeto Alpha</Command.Item>
            <Command.Item onSelect={() => console.log('Projeto Beta')}>Projeto Beta</Command.Item>
          </>
        )}
      </Command.List>
    </Command>
  )
}
```

### 4. Filtro Customizado (ex.: Match Exato de Substring)

```tsx
<Command
  filter={(value, search, keywords) => {
    const haystack = [value, ...(keywords ?? [])].join(' ').toLowerCase()
    return haystack.includes(search.toLowerCase()) ? 1 : 0
  }}
>
  {/* ... */}
</Command>
```
