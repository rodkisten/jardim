# LIFE reuse audit R01

## Existing contracts inspected

| Capability | Canonical implementation | Decision |
| --- | --- | --- |
| Rich editor | DiaryEditor, diary-editor-config, useEditorSerialization | Reuse DiaryEditor; add optional synchronous snapshot handle for explicit save. Preserve RichDocument. |
| Image viewer | ImageViewer | Reuse directly for local blob URL. |
| Video | GardenTweetVideo | Keep existing video.js React player. |
| Media picker | ComposerMedia | Reuse after recorder privacy boundary is explicit. |
| Voice capture | VoiceRecorder | Existing recorder writes Studio catalog and invokes syncStudioAudio. Do not mount in local-only LIFE until explicit local mode exists. |
| Voice playback | VoicePlayer, useVoiceWaveform, VoiceTranscript | Reuse after local-only transcript control is explicit. |
| Attachments | ComposerDB, appendAttachments, GardenDB.attachments, Attachment | Existing composer singleton and publication sync are not interchangeable with LIFE. Preserve existing LIFE blobs until a non-destructive migration is validated. |
| Cloud Sync | client collections, API SyncCollection, Neon functions | LIFE is not an allowed collection. Do not send LIFE data under another collection. Extend canonical protocol only after SQL and privacy review. |

## R01 candidate

Reuse existing Tiptap editor and image viewer. No new editor or player engine.
Snapshot reads current visual document synchronously; Markdown mode preserves raw source.
No automatic publication, upload or deletion. Existing LIFE local database retained.
Inline attachment integration, shared local-db migration, recorder and cloud sync remain pending.
No validation or production deployment claimed.
