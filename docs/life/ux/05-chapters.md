# 🌿 Capítulos

> Wireframe conceitual · exemplos fictícios · #122 · #130

[🌻 Visual Blueprint](../VISUAL-BLUEPRINT.md)

## 📱 Wireframe mobile

```text
‹ LIFE       Capítulos   ＋
┌──────────────────────┐
│ Uma fase de mudanças │
│ 2018–2020 · 8 eventos│
└──────────────────────┘
┌──────────────────────┐
│ Novos caminhos       │
│ 2019–? · 4 eventos   │
└──────────────────────┘
[Ver capítulos sobrepostos]
```

## 🧩 Componentes

ChapterCard, ChapterEditor, TemporalRange, EventPicker. Usar primitives shadcn/Radix, Tailwind e tokens semânticos; CVA para variantes.

## 🧭 Fluxo

Criar capítulo manual, vincular eventos existentes; sobreposição permitida; exportar narrativa revisada.

## 🚦 Estados e exceções

Sem limites exatos mostra aberto; remover vínculo não apaga evento; sugestão de IA fica pendente.

## ✅ Aceite

- [ ] 320/375/390/430 CSS px sem overflow horizontal.
- [ ] VoiceOver, foco visível, teclado iOS, safe areas e reduced motion.
- [ ] Estados vazios, carregamento, erro, offline e sessão expirada verificáveis quando aplicáveis.
- [ ] Nenhum dado privado em logs, feed ou fixtures.
- [ ] Testes de interação e screenshots WebKit com dados sintéticos.
