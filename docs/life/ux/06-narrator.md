# 🎙️ Narrator Studio

> Wireframe conceitual · exemplos fictícios · #124 · #125

[🌻 Visual Blueprint](../VISUAL-BLUEPRINT.md)

## 📱 Wireframe mobile

```text
‹ LIFE          Narrador
00:01:24      ● Gravando
▂▅▃▇▂▆▃▅▂▇▃
[Pausar]       [Concluir]
Transcrição ao vivo
Texto parcial…
──────────────────────
Candidatos · 2
[Revisar evento sugerido]
[Guardar áudio original]
```

## 🧩 Componentes

NarratorStudio, RecorderControls, Waveform, TranscriptEditor, SuggestionReview. Usar primitives shadcn/Radix, Tailwind e tokens semânticos; CVA para variantes.

## 🧭 Fluxo

Permissão explícita; gravar, pausar, concluir; salvar áudio durável; transcrição editável; revisar candidatos.

## 🚦 Estados e exceções

Permissão negada oferece texto; desconexão mantém gravação quando possível; fallback assíncrono; distinguir parcial/final; não prometer recuperação de áudio não persistido.

## ✅ Aceite

- [ ] 320/375/390/430 CSS px sem overflow horizontal.
- [ ] VoiceOver, foco visível, teclado iOS, safe areas e reduced motion.
- [ ] Estados vazios, carregamento, erro, offline e sessão expirada verificáveis quando aplicáveis.
- [ ] Nenhum dado privado em logs, feed ou fixtures.
- [ ] Testes de interação e screenshots WebKit com dados sintéticos.
