# ⏳ Temporal Domain



| Precisão | Exemplo fictício | Representação |
|---|---|---|
| Dia | 2018-05-12 | data civil |
| Mês | maio de 2018 | intervalo do mês |
| Ano | 2018 | intervalo anual |
| Aproximada | por volta de 2018 | limites explícitos ou desconhecidos |
| Intervalo | 2018–2019 | início/fim |
| Relativa | antes do evento A | referência e relação |
| Desconhecida | sem data | sem posição cronológica inventada |

Separar ocorrência, captura, edição e confirmação. Validar calendário, anos bissextos, limites inclusivos/exclusivos, ordenação estável, ciclos em relações e intervalos inconsistentes. Não converter datas civis em UTC à força. Guardar expressão original, proveniência e confiança qualitativa; não confundir precisão com certeza.



[🌻 Índice](README.md) · [Issue mãe](https://github.com/rodkisten/jardim/issues/118)

## Invariantes

- Limites civis inclusivos, nulos quando desconhecidos; não fabricar dia para ordenar.
- Relações before/after/during são restrições independentes; detectar ciclos e contradições sem apagar relatos.
- Ordenação de apresentação determinística não implica certeza histórica.
- Testar anos bissextos, intervalos sobrepostos, datas inválidas e mudança de fuso.
