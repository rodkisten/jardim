# 📸 Acervo

> Wireframe conceitual · exemplos fictícios · #123 · #126 · #128

[🌻 Visual Blueprint](../VISUAL-BLUEPRINT.md)

## 📱 Wireframe mobile

```text
‹ LIFE          Acervo
[Fotos] [Áudios] [Músicas]
[Importar +] [Filtros]
┌──────┐ ┌──────┐
│ Foto │ │ Foto │
└──────┘ └──────┘
Origem · data aproximada
[Vincular a evento]
Importações · 1 pendente
[Revisar candidatos]
```

## 🧩 Componentes

MediaGrid, MediaPreview, EvidenceDrawer, ImportSheet, TrackLink. Usar primitives shadcn/Radix, Tailwind e tokens semânticos; CVA para variantes.

## 🧭 Fluxo

Selecionar arquivos ou provedor autorizado; staging; revisar metadados; associar a evento; revogar acesso.

## 🚦 Estados e exceções

Placeholder para mídia expirada; retry individual; sem autoplay; vídeo com video.js; remover vínculo distinto de excluir arquivo.

## ✅ Aceite

- [ ] 320/375/390/430 CSS px sem overflow horizontal.
- [ ] VoiceOver, foco visível, teclado iOS, safe areas e reduced motion.
- [ ] Estados vazios, carregamento, erro, offline e sessão expirada verificáveis quando aplicáveis.
- [ ] Nenhum dado privado em logs, feed ou fixtures.
- [ ] Testes de interação e screenshots WebKit com dados sintéticos.
