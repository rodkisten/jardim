# 🌱 Memory Seeds

> Wireframe conceitual · exemplos fictícios · #120

[🌻 Visual Blueprint](../VISUAL-BLUEPRINT.md)

## 📱 Wireframe mobile

```text
‹ LIFE        Sementes
O que você lembrou?
┌──────────────────────┐
│ Escreva livremente…  │
└──────────────────────┘
[🎙 Voz] [📷 Foto] [🔗 Link]
Salvo neste dispositivo
[Guardar lembrança]
Inbox · 3 sementes
• Lembrança sem data
• Áudio para revisar
```

## 🧩 Componentes

MemorySeedComposer, Textarea, AttachmentPicker, SeedInbox, SyncStatus. Usar primitives shadcn/Radix, Tailwind e tokens semânticos; CVA para variantes.

## 🧭 Fluxo

Capturar sem título ou data; autosave local; promover para um ou vários eventos sem perder original.

## 🚦 Estados e exceções

Offline permite texto; upload pendente separado; falha de quota mostra erro e opção de copiar/exportar; não afirmar salvo antes da transação.

## ✅ Aceite

- [ ] 320/375/390/430 CSS px sem overflow horizontal.
- [ ] VoiceOver, foco visível, teclado iOS, safe areas e reduced motion.
- [ ] Estados vazios, carregamento, erro, offline e sessão expirada verificáveis quando aplicáveis.
- [ ] Nenhum dado privado em logs, feed ou fixtures.
- [ ] Testes de interação e screenshots WebKit com dados sintéticos.
