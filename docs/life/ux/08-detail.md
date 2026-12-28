# 📖 Detalhe da memória

> Wireframe conceitual · exemplos fictícios · #120 · #123 · #125

[🌻 Visual Blueprint](../VISUAL-BLUEPRINT.md)

## 📱 Wireframe mobile

```text
‹ Timeline        ⋯
Uma viagem
Maio de 2020 · aproximado
[Pessoa A] [Capítulo]
Narrativa original…
[Foto] [Áudio] [Música]
Evidências · 2
Origem: relato manual
[Histórico] [Editar]
```

## 🧩 Componentes

LifeEventDetail, EvidenceDrawer, RevisionHistory, MediaPreview. Usar primitives shadcn/Radix, Tailwind e tokens semânticos; CVA para variantes.

## 🧭 Fluxo

Abrir evidência, editar evento, revisar histórico, exportar ou excluir com confirmação.

## 🚦 Estados e exceções

Conteúdo íntimo não aparece em notificações; links privados expirados têm retry; exclusão com tombstone.

## ✅ Aceite

- [ ] 320/375/390/430 CSS px sem overflow horizontal.
- [ ] VoiceOver, foco visível, teclado iOS, safe areas e reduced motion.
- [ ] Estados vazios, carregamento, erro, offline e sessão expirada verificáveis quando aplicáveis.
- [ ] Nenhum dado privado em logs, feed ou fixtures.
- [ ] Testes de interação e screenshots WebKit com dados sintéticos.
