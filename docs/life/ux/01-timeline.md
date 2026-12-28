# 🗓️ Timeline

> Wireframe conceitual · exemplos fictícios · #120 · #121

[🌻 Visual Blueprint](../VISUAL-BLUEPRINT.md)

## 📱 Wireframe mobile

```text
‹ Jardim       LIFE      ⚙
Minha história
[Ano ▾] [Pessoa ▾] [Filtros]
2020 · capítulo fictício
●  Maio de 2020
│  Uma viagem
│  [foto]  [áudio]
●  Por volta de 2019
│  Uma mudança
Sem data · 3 memórias
Timeline  Inbox  ＋  Pessoas  Acervo
```

## 🧩 Componentes

LifeTimeline, LifeEventCard, FilterSheet, TemporalGroup, SyncStatus. Usar primitives shadcn/Radix, Tailwind e tokens semânticos; CVA para variantes.

## 🧭 Fluxo

Abrir card → detalhe → editar; filtros preservam scroll; alternar captura/cronologia.

## 🚦 Estados e exceções

Skeleton somente sem cache; lista vazia com CTA; erro mantém cache; intervalos sobrepostos exibem precisão, não ordem histórica inventada.

## ✅ Aceite

- [ ] 320/375/390/430 CSS px sem overflow horizontal.
- [ ] VoiceOver, foco visível, teclado iOS, safe areas e reduced motion.
- [ ] Estados vazios, carregamento, erro, offline e sessão expirada verificáveis quando aplicáveis.
- [ ] Nenhum dado privado em logs, feed ou fixtures.
- [ ] Testes de interação e screenshots WebKit com dados sintéticos.
