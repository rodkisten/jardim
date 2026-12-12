import { culturalLink } from "./cultural-link";
export function spotifyUri(value: string) {
  const link = culturalLink(value);
  if (link?.provider !== "Spotify") return undefined;
  return (
    "spotify:" + link.kind + ":" + new URL(link.href).pathname.split("/").at(-1)
  );
}
type Controller = { destroy(): void };
type Api = {
  createController(
    element: HTMLElement,
    options: { uri: string; width: string; height: number },
    callback: (controller: Controller) => void,
  ): void;
};
type SpotifyWindow = Window & { onSpotifyIframeApiReady?: (api: Api) => void };
let loading: Promise<Api> | undefined;
export function loadSpotifyEmbedApi() {
  if (loading) return loading;
  loading = new Promise<Api>((resolve, reject) => {
    const win = window as SpotifyWindow;
    const previous = win.onSpotifyIframeApiReady;
    const script = document.createElement("script");
    const cleanup = () => {
      window.clearTimeout(timer);
      script.onerror = null;
      win.onSpotifyIframeApiReady = previous;
    };
    const fail = () => {
      cleanup();
      script.remove();
      reject(new Error("Spotify unavailable"));
    };
    const timer = window.setTimeout(fail, 12000);
    win.onSpotifyIframeApiReady = (api) => {
      cleanup();
      resolve(api);
      previous?.(api);
    };
    script.src = "https://open.spotify.com/embed/iframe-api/v1";
    script.async = true;
    script.onerror = fail;
    document.head.append(script);
  }).catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
}
