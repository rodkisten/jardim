# Operação Raízes

## 01 · Composer generation fence

Dexie v3 adds a durable generation record. Clearing a draft advances the generation even when the draft row disappears. Explicit undefined revisions are guarded; legacy unconditional maintenance calls remain supported. Old tabs cannot recreate a cleared draft using an empty revision. Legacy localStorage is ignored after a recorded clear. The separate memory publication and composer cleanup transactions still require idempotency work in a later stage.
