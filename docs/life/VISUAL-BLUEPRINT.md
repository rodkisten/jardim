# 🌻 LIFE · Product Experience & Visual Blueprint

> [!NOTE]
> Especificação proposta, não implementação. Wireframes textuais e fluxos Mermaid, sem dados pessoais reais.

## 🧭 Navegação

```mermaid
flowchart TD
 J[Jardim] --> L[LifeShell]
 L --> T[Timeline]
 L --> S[Seeds Inbox]
 L --> P[Pessoas]
 L --> A[Acervo]
 L --> C[Capítulos]
 T --> D[Detalhe]
 D --> E[Editor temporal]
 S --> Q[Captura rápida]
 Q --> N[Narrator Studio]
 N --> R[Revisão]
 R --> E
 A --> R
 P --> T
 C --> T
```

Bottom navigation proposta: Timeline, Inbox, ação central de captura, Pessoas, Acervo. Capítulos e configurações acessíveis pelo cabeçalho. Rotas privadas sob /life (confirmar router real); back preserva filtros e scroll. Desktop usa sidebar equivalente. Feature flag off por padrão.

## 📱 Telas

| Tela | Epic | Wireframe |
|---|---|---|
| 🗓️ Timeline | #120 · #121 | [Abrir](ux/01-timeline.md) |
| 🌱 Memory Seeds | #120 | [Abrir](ux/02-seeds.md) |
| ⏳ Editor temporal | #120 · #127 | [Abrir](ux/03-editor.md) |
| 🫂 Pessoas | #122 | [Abrir](ux/04-people.md) |
| 🌿 Capítulos | #122 · #130 | [Abrir](ux/05-chapters.md) |
| 🎙️ Narrator Studio | #124 · #125 | [Abrir](ux/06-narrator.md) |
| 📸 Acervo | #123 · #126 · #128 | [Abrir](ux/07-library.md) |
| 📖 Detalhe da memória | #120 · #123 · #125 | [Abrir](ux/08-detail.md) |

## 🎨 Direção visual

Dark-first, superfícies neutras, verde botânico como accent semântico, tipografia do Jardim, datas tabulares, cards compactos, mídia sob demanda. Sem gradientes obrigatórios ou glass generalizado. Tokens existentes primeiro; não fixar cores antes de auditar tema. Alvos de toque preferencialmente 44 CSS px, contraste WCAG AA, safe areas, 16px mínimo em campos iOS, zoom de acessibilidade preservado. Sheet com foco restaurado, teclado sem esconder CTA. Sem animação obrigatória.

## 🧩 Contratos de UI

| Componente | Primitive | Estado |
|---|---|---|
| LifeShell | Tabs / navigation | rota, flag, sessão |
| LifeEventCard | Card / Badge | precisão, revisão, mídia |
| TemporalDatePicker | Select / Input / Calendar | precisão, limites, expressão |
| LifeEventEditor | Sheet / Form | dirty, saving, conflict |
| MemorySeedComposer | Textarea / Button | draft, local, queued |
| EvidenceDrawer | Sheet / Accordion | origem, confiança, revisão |
| NarratorStudio | Button / Progress | permission, recording, paused, finalizing |
| MediaGrid | Card / Dialog | loading, expired, retry |

## 🔄 Persistência e feedback

```mermaid
stateDiagram-v2
 [*] --> Editing
 Editing --> LocalSaving
 LocalSaving --> LocalSaved
 LocalSaving --> LocalError
 LocalError --> Editing
 LocalSaved --> Queued
 Queued --> Syncing
 Syncing --> Synced
 Syncing --> Queued: offline or retry
 Syncing --> Conflict
 Conflict --> Editing: review
 Synced --> Editing
```

Não usar toast de sucesso remoto para gravação local. Estado persistente e acessível via aria-live moderado; conflito não sobrescreve original. Sessão expirada bloqueia acesso privado e pausa sync; troca de conta isola cache. Erros não incluem narrativa.

## 🧪 Validação

Testar WebKit mobile 320/375/390/430, Safari físico quando disponível, teclado, VoiceOver, zoom, safe areas, dark mode, offline/reload, retry, duas contas, mídia expirada e flag off. Não declarar testes executados nesta etapa documental.

[Índice](README.md)
