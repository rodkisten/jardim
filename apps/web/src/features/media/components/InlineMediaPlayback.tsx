import GardenTweetVideo from "../../../components/GardenTweetVideo";
import { VoicePlayer } from "../../../components/VoicePlayer";

export function InlineMediaPlayback({
  id,
  url,
  mime,
  privateMedia,
}: {
  id: string;
  url: string;
  mime: string;
  privateMedia: boolean;
}) {
  if (mime.startsWith("video/"))
    return privateMedia ? (
      <GardenTweetVideo src={url} ratio={16 / 9} />
    ) : (
      <video src={url} controls playsInline className="w-full" />
    );
  if (privateMedia && mime.startsWith("audio/"))
    return <VoicePlayer id={id} url={url} localOnly />;
  return <audio src={url} controls className="w-full" />;
}
