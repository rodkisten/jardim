import { createContext } from "react";
import type { ComposerAttachment } from "../../../utils/composer-store";
export const MediaContext = createContext<ComposerAttachment[]>([]);
export const MediaReplaceContext = createContext<
  ((id: string, file: File) => Promise<void>) | null
>(null);

/** Private editors must not invoke shared enrichment services. */
export const PrivateMediaContext = createContext(false);
