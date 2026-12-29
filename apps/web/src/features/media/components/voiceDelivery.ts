import { audioExtension } from "./voiceDiagnostics";
import { deleteVoiceDraft } from "./voiceRecovery";

interface VoiceDelivery {
  blob: Blob;
  outputType: string;
  draftId: string;
  localScope?: string;
  onPersistRecording?: (file: File, id: string) => Promise<void>;
  onFiles: (files: File[]) => void;
  writes: Promise<void>;
}

export async function deliverVoiceRecording({
  blob,
  outputType,
  draftId,
  localScope,
  onPersistRecording,
  onFiles,
  writes,
}: VoiceDelivery) {
  if (localScope) {
    await writes;
    if (!onPersistRecording) throw new Error("Persistência indisponível");
    const file = new File(
      [blob],
      "voz-" + draftId + "." + audioExtension(blob),
      { type: outputType },
    );
    await onPersistRecording(file, draftId);
    await deleteVoiceDraft(draftId);
    return;
  }
  const extension =
    outputType === "audio/wav"
      ? ".wav"
      : outputType === "audio/mp4"
        ? ".m4a"
        : ".webm";
  onFiles([
    new File([blob], "voz-" + crypto.randomUUID() + extension, {
      type: outputType,
    }),
  ]);
}
