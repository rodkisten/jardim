import type { Memory } from "@rodkisten/jardim-contracts";
import { RichMemory } from "../RichMemory";
import { MemoryTrackList } from "./MemoryTrackList";
import { SpotifyEmbed } from "../../../../components/SpotifyEmbed";
import { LinkPreviews } from "../../../../components/LinkPreviews";
import { spotifyTracks } from "../../../../utils/timeline-spotify";
import { MemoryAttachments } from "./MemoryAttachments";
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
  return (
    <>
      {!compact && structured && (
        <RichMemory memory={memory} preview compactSpotify={timeline} />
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
        <MemoryAttachments attachments={attachments} />
      )}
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
