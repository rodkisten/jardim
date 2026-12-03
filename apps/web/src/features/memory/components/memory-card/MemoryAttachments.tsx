import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Attachment } from '../../../../components/Attachment';
export function MemoryAttachments({ attachments }: { attachments: string[] }) {
  const [index, setIndex] = useState(0);
  const activeAttachment = Math.min(index, Math.max(0, attachments.length - 1));
  if (!attachments.length) return null;
  return (
          <div className="space-y-2">
            <Attachment key={attachments[activeAttachment]} id={attachments[activeAttachment]} />
            {attachments.length > 1 && (
              <div className="flex items-center justify-between rounded-lg bg-muted p-1">
                <button
                  type="button"
                  aria-label="Anexo anterior"
                  disabled={activeAttachment === 0}
                  onClick={() => setIndex(activeAttachment - 1)}
                  className="rounded-md p-2 disabled:opacity-30"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {activeAttachment + 1} / {attachments.length}
                </span>
                <button
                  type="button"
                  aria-label="Próximo anexo"
                  disabled={activeAttachment === attachments.length - 1}
                  onClick={() => setIndex(activeAttachment + 1)}
                  className="rounded-md p-2 disabled:opacity-30"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            )}
          </div>
  );
}
