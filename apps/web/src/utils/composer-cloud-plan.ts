export type DraftStageState = {
  remoteRevision: number;
  baselineRevision: number;
  pending: boolean;
  hasAttachments: boolean;
  envelopeBytes: number;
  deleted: boolean;
  unchanged: boolean;
};
export function planDraftStage(state: DraftStageState) {
  if (state.pending) return "wait" as const;
  if (state.remoteRevision !== state.baselineRevision)
    return "conflict" as const;
  if (state.hasAttachments) return "attachments-required" as const;
  if (state.envelopeBytes > 65536) return "oversized" as const;
  if (state.unchanged || (state.deleted && state.remoteRevision === 0))
    return "noop" as const;
  return "stage" as const;
}
