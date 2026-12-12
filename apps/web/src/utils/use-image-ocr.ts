import { useLiveQuery } from "dexie-react-hooks";
import { useMemo } from "react";
import {
  imageOcrIndex,
  indexedMemoryText,
  type OcrMemory,
} from "./image-ocr-index";

export function useImageOcr(memories: OcrMemory[]) {
  const jobs = useLiveQuery(() => imageOcrIndex.jobs.toArray().catch(() => []));
  const text = useMemo(
    () => indexedMemoryText(memories, jobs ?? []),
    [memories, jobs],
  );
  const complete = jobs?.filter((job) => job.state === "complete").length ?? 0;
  const pending = jobs?.filter((job) => job.state === "pending").length ?? 0;
  const failed = jobs?.filter((job) => job.state === "failed").length ?? 0;
  const retry = () =>
    imageOcrIndex.jobs.where("state").equals("failed").modify({
      state: "pending",
      attempts: 0,
      nextAt: 0,
      lease: undefined,
    });
  return { text, jobs: jobs ?? [], complete, pending, failed, retry };
}
