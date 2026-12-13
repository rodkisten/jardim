import type { Memory } from "@rodkisten/jardim-contracts";
import { RichMemory } from "../RichMemory";
import { MemoryTrackList } from "./MemoryTrackList";
import { SpotifyEmbed } from "../../../../components/SpotifyEmbed";
import { LinkPreviews } from "../../../../components/LinkPreviews";
import { spotifyTracks } from "../../../../utils/timeline-spotify";
import { MemoryAttachments } from "./MemoryAttachments";
import { Attachment, HideInlineAudio } from "../../../../components/Attachment";
import { attrs, nodes } from "../../lib/rich-node-utils";

function richAttachmentIds(content: unknown, depth = 0): string[] {
  if (depth >= 12) return [];
  return nodes(content).flatMap((node) => {
    const id = attrs(node).id;
    return [
      ...(node.type === "jardimMedia" && typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id) ? [id] : []),
      ...richAttachmentIds(node.content, depth + 1),
    ];
  });
}
export function MemoryCardBody({
  memory,
  compact,
  timeline,
  structured,
  spotify,
  excerpt,
  attachments,
  links,
  showPreview,
}: {
  memory: Memory;
  compact: boolean;
  timeline: boolean;
  structured: boolean;
  spotify?: string;
  excerpt: string;
  attachments: string[];
  links: string[];
  showPreview: boolean;
}) {
  const audioIds = timeline ? [...new Set([...attachments, ...richAttachmentIds(memory.richDocument?.content)])] : [];
  return (
    <>
      {!compact && structured && (
        <HideInlineAudio.Provider value={timeline}>
          <RichMemory memory={memory} preview compactSpotify={timeline} />
        </HideInlineAudio.Provider>
      )}
      {!compact && !structured && spotify && !timeline && (
        <SpotifyEmbed value={spotify} />
      )}
      {timeline && !structured && (
        <MemoryTrackList tracks={spotifyTracks(memory)} />
      )}
      {!compact && !structured && excerpt && (
        <p className="line-clamp-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
          {excerpt}
        </p>
      )}
      {!compact && !structured && attachments.length > 0 && (
        <HideInlineAudio.Provider value={timeline}>
          <MemoryAttachments attachments={attachments} />
        </HideInlineAudio.Provider>
      )}
      {audioIds.map((id) => <Attachment key={id} id={id} audioOnly />)}
      {!compact &&
        !structured &&
        showPreview &&
        links.some((link) => link !== spotify) && (
          <LinkPreviews
            text={links.find((link) => link !== spotify) ?? ""}
            fallback={
              <p className="text-xs text-muted-foreground">
                Preview indisponível ou desativado nas preferências.
              </p>
            }
          />
        )}
    </>
  );
}
