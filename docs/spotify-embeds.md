# Spotify native embeds

Requested 2026-11-30. Pending implementation after Cloud Sync foundation.
Detect supported open.spotify.com links in TipTap/ProseMirror and memory link previews. Use Spotify's official IFrame API for embedded playback, not the Web Playback SDK (which has different authentication and playback requirements). Validate host and supported resource type/ID; never interpolate arbitrary HTML. Lazy-load the official script once, manage controller lifecycle and cleanup, provide accessible fallback link and offline placeholder. Preserve existing non-Spotify previews. Audit CSP frame-src/script-src and consent for third-party loading. Test track, album, playlist, episode and show URLs, malformed URLs and duplicate mounts. No autoplay by default.
