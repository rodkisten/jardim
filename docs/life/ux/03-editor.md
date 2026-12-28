# ⏳ Editor temporal

> Wireframe conceitual · exemplos fictícios · #120 · #127

[🌻 Visual Blueprint](../VISUAL-BLUEPRINT.md)

## 📱 Wireframe mobile

```text
Cancelar      Evento      Salvar
Título [Uma viagem]
Narrativa [...........]
Quando aconteceu?
[Dia] [Mês] [Ano]
[Intervalo] [Relativo] [?]
Ano [2020 ▾]
[x] Data aproximada
Expressão original: ...
[Pessoas +] [Capítulos +]
[Anexos +]
```

## 🧩 Componentes

LifeEventEditor, Sheet, TemporalDatePicker, Select, Checkbox, PersonPicker. Usar primitives shadcn/Radix, Tailwind e tokens semânticos; CVA para variantes.

## 🧭 Fluxo

Editar precisão sem perder expressão original; relativo seleciona evento e antes/depois/durante; salvar revisão.

## 🚦 Estados e exceções

Calendário inválido bloqueia salvar; conflito preserva versões; desconhecido válido; cancelar com alterações oferece guardar rascunho.

## ✅ Aceite

- [ ] 320/375/390/430 CSS px sem overflow horizontal.
- [ ] VoiceOver, foco visível, teclado iOS, safe areas e reduced motion.
- [ ] Estados vazios, carregamento, erro, offline e sessão expirada verificáveis quando aplicáveis.
- [ ] Nenhum dado privado em logs, feed ou fixtures.
- [ ] Testes de interação e screenshots WebKit com dados sintéticos.
