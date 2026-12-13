import type { CSSProperties } from "react";
import { Video, VideoPlayer, VideoSkin } from "@videojs/react/video";
import "@videojs/react/video/skin.css";

export default function GardenTweetVideo({
  src,
  poster,
  ratio,
}: {
  src: string;
  poster?: string;
  ratio: number;
}) {
  return (
    <VideoPlayer>
      <VideoSkin
        style={{
          width: "100%",
          aspectRatio: String(ratio),
          "--media-controls-before-start": "visible",
        } as CSSProperties}
      >
        <Video src={src} poster={poster} playsInline preload="metadata" />
      </VideoSkin>
    </VideoPlayer>
  );
}
