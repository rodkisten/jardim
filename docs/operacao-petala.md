# Operação Pétala: editor unificado

## Objetivo

TipTap/ProseMirror visual por padrão, experiência Notion, Markdown nativo e Garden UI editável. CodeMirror 6 somente sob demanda. Nunca manter dois editores ativos sincronizando continuamente.

## Fase 0 — auditoria e compatibilidade

- [ ] Inventariar extensões TipTap, schemas RichDocument, codecs Markdown, Garden UI, mídia, notas e persistência.
- [ ] Criar fixtures de documentos antigos, incluindo blocos desconhecidos, temas, áudio, imagens, links culturais, tabelas e snippets.
- [ ] Definir codec versionado e round-trip sem perda semântica; preservar fonte original quando conversão não for segura.
- [ ] Auditar journal, tombstones, concorrência, publicação e recuperação; nenhuma migração destrutiva.

## Fase 1 — editor visual padrão

- [ ] TipTap como fonte de verdade em modo visual; desativar rerender por transação.
- [ ] CodeMirror lazy-loaded em modo fonte explícito; transição transacional, flush e validação antes de trocar.
- [ ] Preservar seleção, histórico quando possível, IME, teclado iOS, anexos e rascunhos.
- [ ] Markdown shortcuts: headings, listas, checklist, citação, negrito, itálico, código, divisor, hashtags.
- [ ] Remover sincronização contínua entre dois editores; modo leitura separado.
- [ ] Persistir fonte bruta inválida sem bloquear escrita; impedir publicação destrutiva e oferecer recuperação.

## Fase 2 — blocos Garden UI

- [ ] Registry tipado único com schema Zod, parser, serializer, comandos e NodeView por tipo.
- [ ] Blocos desconhecidos preservados como nós opacos editáveis em fonte.
- [ ] Menu slash pesquisável, teclado e touch; toolbar contextual, inserção de mídia e links.
- [ ] NodeViews separados para charts, indicadores, timeline, project board, cards, tabelas, temas, fé, Spotify, YouTube e áudio; reutilizar renderers existentes.
- [ ] Edição de propriedades sem JSON manual; lazy mount de componentes pesados; sem perda de atributos.
- [ ] Drag/drop, duplicar, mover, excluir, templates e blocos recolhíveis.

## Fase 3 — persistência e performance

- [ ] ProseMirror JSON canônico no modo visual, Markdown interoperável; manter contratos atuais até migração versionada.
- [ ] Checkpoints assíncronos, journal recuperável, Dexie e cloud revision-aware; flush em blur, troca de modo, publicação e pagehide.
- [ ] Nenhuma escrita síncrona ou rede por tecla; parsing pesado fora do caminho crítico, worker quando viável.
- [ ] Instrumentar callback, input-to-paint, long tasks, renderizações e custo de NodeViews; medir Safari iPhone com documentos reais.
- [ ] Metas: p95 callback <=4 ms, 60 FPS quando dispositivo permitir; metas não são medições.
- [ ] UX mobile-first, dark sem amarelo hardcoded, zoom estável, shadcn/Radix, componentes pequenos.

## Fase 4 — qualidade e rollout

- [ ] Testes unitários de codec, input rules, registry, modos, recuperação, concorrência e publicação; fixtures legadas.
- [ ] Typecheck e testes na VPS via Orb; Oxfmt/Oxlint e Code Standards sem inflar baseline.
- [ ] Preview único do PR, verificar iPhone, acessibilidade, teclado, colagem e mídia.
- [ ] Rollout reversível, sem merge até aprovação; manter main estável e sincronizar correções de Raízes.
- [ ] Commits intermediários [skip ci], final [deploy], acompanhar jobs até terminal; autor Rod Costa quando ferramenta permitir.

Referência: https://tiptap.dev/docs/examples/basics/markdown-shortcuts

## Critérios de aceitação

Editor visual padrão inclusive para notas antigas compatíveis; fonte opcional; zero perda de blocos, anexos ou rascunhos; nenhuma conversão contínua entre editores; testes/typecheck verdes; preview validado no iPhone; rollback documentado. Não declarar performance validada sem medição.
