# 🎨 3. Design system & UI

| Componente | Comportamento |
|---|---|
| LifeShell | Área privada, navegação e feature flag |
| MemorySeedComposer | Captura rápida, autosave, offline |
| LifeTimeline | Agrupamento temporal, paginação e filtros |
| LifeEventCard | Precisão, badges, mídia, pessoas |
| TemporalDatePicker | Dia, mês, ano, intervalo, relativo, desconhecido |
| LifeEventEditor | Sheet mobile, validação, histórico |
| PersonChip / ChapterChip | Vínculos e navegação contextual |
| EvidenceDrawer | Origem, candidatos e revisão |
| SyncStatus | Estado real, retry e conflitos |
| NarratorStudio | Gravação, transcrição e revisão |

React + Tailwind + shadcn/ui/Radix; tokens semânticos, dark mode, CVA quando necessário. Sem CSS inline salvo valores dinâmicos indispensáveis. Acessibilidade, reduced motion, safe areas, teclado iOS, foco, contraste, touch targets e ausência de zoom involuntário. Testar 320/375/390/430 px. Não carregar mídia pesada antes de interação.



[🌻 Índice](README.md) · [Issue mãe](https://github.com/rodkisten/jardim/issues/118)
