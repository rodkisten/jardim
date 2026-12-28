# 🫂 Pessoas

> Wireframe conceitual · exemplos fictícios · #122

[🌻 Visual Blueprint](../VISUAL-BLUEPRINT.md)

## 📱 Wireframe mobile

```text
‹ LIFE        Pessoas    ＋
[Buscar nome ou alias]
◉ Pessoa A · 4 memórias
◉ Pessoa B · 2 memórias
──────────────────────
Pessoa A
[Editar] [Ocultar]
Aliases · 2
Relações · períodos
Memórias compartilhadas
[Ver timeline filtrada]
```

## 🧩 Componentes

PersonList, PersonProfile, Avatar, AliasEditor, RelationshipEditor. Usar primitives shadcn/Radix, Tailwind e tokens semânticos; CVA para variantes.

## 🧭 Fluxo

Criar pessoa manualmente, associar evento, navegar por timeline; merge com preview e reversão.

## 🚦 Estados e exceções

Sem foto usa iniciais; nomes iguais não são merge automático; ocultar não exclui eventos; relações indefinidas permitidas.

## ✅ Aceite

- [ ] 320/375/390/430 CSS px sem overflow horizontal.
- [ ] VoiceOver, foco visível, teclado iOS, safe areas e reduced motion.
- [ ] Estados vazios, carregamento, erro, offline e sessão expirada verificáveis quando aplicáveis.
- [ ] Nenhum dado privado em logs, feed ou fixtures.
- [ ] Testes de interação e screenshots WebKit com dados sintéticos.
