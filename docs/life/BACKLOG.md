# 🗺️ 8. Master backlog

| Epic | Entrega | Prioridade | Dependência |
|---|---|---|---|
| LIFE.00 | Auditoria, contratos, ADRs e threat model | P0 | — |
| LIFE.01 | Domínio temporal, schemas, migrations, seeds, editor, timeline, sync | P0 | .00 |
| LIFE.02 | Timeline avançada, filtros, histórico, acessibilidade | P0 | .01 |
| LIFE.03 | Pessoas, relações, capítulos e aliases | P1 | .01 |
| LIFE.04 | Mídia privada, anexos, proveniência | P1 | .01 |
| LIFE.05 | Narrator Studio / ASR | P1 | .01, ASR |
| LIFE.06 | Extração assistiva e revisão de candidatos | P1 | .03, .05 |
| LIFE.07 | Importadores autorizados e staging | P2 | .04 |
| LIFE.08 | Reconciliação temporal e deduplicação | P2 | .06, .07 |
| LIFE.09 | Soundtrack da vida | P2 | .04 |
| LIFE.10 | Busca semântica privada e perguntas com fontes | P2 | .03, .08 |
| LIFE.11 | Autobiografia, retrospectivas opt-in e exportação | P2 | .08, .09 |
| LIFE.12 | Hardening, recuperação, portabilidade e release | P0 gate | todas as fases liberadas |

<details open>
<summary>🚧 LIFE.00 + LIFE.01 · checklist de execução</summary>

- [ ] Recuperar contratos completos e confirmar HEAD atual.
- [ ] Resolver indisponibilidade Orb HTTP 530 ou executar fallback VPS.
- [ ] Criar branch/worktree isolada e inventariar migrations/rotas existentes.
- [ ] Definir ADR de persistência canônica e isolamento de proprietário.
- [ ] Implementar tipos, schemas e testes de temporalidade.
- [ ] Implementar migrations aditivas e testes de upgrade.
- [ ] Implementar Memory Seeds, eventos, editor e autosave transacional.
- [ ] Implementar outbox, idempotência, retry e resolução de conflitos.
- [ ] Implementar timeline mobile-first com feature flag desligada.
- [ ] Validar isolamento de usuário e ausência de vazamento para feed/telemetria.
- [ ] Executar Oxfmt, Oxlint, TS7, testes afetados e gates reais do repositório.
- [ ] Executar WebKit mobile e smoke Safari iPhone real quando disponível.
- [ ] Publicar commit [skip ci] e executar CI de validação sem deploy.
</details>

<details>
<summary>🌿 LIFE.02–LIFE.12 · critérios de aceite</summary>

- [ ] .02: filtros combináveis, navegação estável, histórico, keyboard e screen reader.
- [ ] .03: relações temporais, capítulos sobrepostos, aliases, merge reversível.
- [ ] .04: upload privado, quotas, tipos validados, acesso autorizado e remoção.
- [ ] .05: gravação interrompível, transcrição revisável, recuperação de falhas.
- [ ] .06: candidatos com fonte, revisão explícita, nenhum fato inventado.
- [ ] .07: importação seletiva, deduplicação, revogação, erros recuperáveis.
- [ ] .08: conflitos e datas contraditórias preservados, sugestões explicáveis.
- [ ] .09: música da época versus associação atual, links e metadados.
- [ ] .10: busca por pessoa/data/texto, respostas com fontes, abstinência quando não houver evidência.
- [ ] .11: exportação Markdown/JSON e mídia autorizada, capítulos editáveis, retrospectivas opt-in.
- [ ] .12: backup/restore testado, threat model revisado, isolamento, performance e release controlado.
</details>



[🌻 Índice](README.md) · [Issue mãe](https://github.com/rodkisten/jardim/issues/118)

## Issues rastreáveis

| Epic | Entrega | Issue | Estado |
|---|---|---|---|
| LIFE.00 | Discovery & ADRs | [#119](https://github.com/rodkisten/jardim/issues/119) | Planejado |
| LIFE.01 | Foundation & Timeline | [#120](https://github.com/rodkisten/jardim/issues/120) | Planejado |
| LIFE.02 | Timeline avançada | [#121](https://github.com/rodkisten/jardim/issues/121) | Planejado |
| LIFE.03 | Memory Graph | [#122](https://github.com/rodkisten/jardim/issues/122) | Planejado |
| LIFE.04 | Media & Evidence | [#123](https://github.com/rodkisten/jardim/issues/123) | Planejado |
| LIFE.05 | Narrator Studio | [#124](https://github.com/rodkisten/jardim/issues/124) | Planejado |
| LIFE.06 | Memory Intelligence | [#125](https://github.com/rodkisten/jardim/issues/125) | Planejado |
| LIFE.07 | Source Integrations | [#126](https://github.com/rodkisten/jardim/issues/126) | Planejado |
| LIFE.08 | Temporal Reconciliation | [#127](https://github.com/rodkisten/jardim/issues/127) | Planejado |
| LIFE.09 | Soundtrack | [#128](https://github.com/rodkisten/jardim/issues/128) | Planejado |
| LIFE.10 | Memory Explorer | [#129](https://github.com/rodkisten/jardim/issues/129) | Planejado |
| LIFE.11 | Autobiografia & Export | [#130](https://github.com/rodkisten/jardim/issues/130) | Planejado |
| LIFE.12 | Hardening & Release | [#131](https://github.com/rodkisten/jardim/issues/131) | Planejado |
