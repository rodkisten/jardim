import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Memory } from "@rodkisten/jardim-contracts";
import { TimelineEntries } from "../src/features/timeline/components/TimelineEntries";
import type { TimelineMediaStack } from "../src/features/timeline/components/TimelineMediaStack";
import type { MemoryCard } from "../src/features/memory/components/MemoryCard";

const track = vi.hoisted(() => vi.fn());
const preview = vi.hoisted(() => vi.fn());
vi.mock("../src/utils/music-providers", () => ({ fetchSpotifyTrack: track }));
vi.mock("../src/utils/link-cache", () => ({ loadLink: preview }));
// Simulate a stalled IndexedDB history query, independent of the memory database.
vi.mock("dexie-react-hooks", () => ({ useLiveQuery: () => undefined }));
vi.mock("../src/utils/music-insights-local", () => ({ musicDB: {} }));
vi.mock("../src/features/activity/components/ActivityStack", () => ({
  ActivityStack: () => null,
}));
vi.mock("../src/features/timeline/components/TimelineGitHubStack", () => ({
  TimelineGitHubStack: () => null,
}));
vi.mock("../src/features/memory/components/MemoryCard", () => ({
  MemoryCard: ({ memory }: ComponentProps<typeof MemoryCard>) => (
    <p>{memory.title}</p>
  ),
}));
vi.mock("../src/features/timeline/components/TimelineMediaStack", () => ({
  TimelineMediaStack: ({
    memories,
    previewAlbum,
  }: ComponentProps<typeof TimelineMediaStack>) => (
    <p data-album={previewAlbum?.album}>
      {memories.map((memory) => memory.title).join(", ")}
    </p>
  ),
}));

function memory(title: string, trackId?: string): Memory {
  return {
    id: crypto.randomUUID(),
    title,
    body: trackId ? `https://open.spotify.com/track/${trackId}` : title,
    tags: trackId ? ["spotify"] : [],
    createdAt: "2026-12-28T14:00:00.000Z",
  };
}

describe("timeline progressive feed", () => {
  let root: Root;
  let container: HTMLDivElement;
  const note = memory("Published memory");
  const first = memory("First track", "A".repeat(22));
  const second = memory("Second track", "B".repeat(22));
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    track.mockReset();
    preview.mockReset();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  async function render(memories: Memory[]) {
    await act(async () => {
      root.render(
        <TimelineEntries
          memories={memories}
          mode={undefined}
          compact={false}
        />,
      );
    });
  }
  it("renders new posts immediately even while Spotify and listening history never resolve", async () => {
    vi.useFakeTimers();
    track.mockImplementation(() => new Promise(() => {}));
    await render([first]);
    await render([note, first]);
    expect(container.textContent).toContain(note.title);
    expect(container.textContent).toContain(first.title);
    expect(
      container.querySelector('[aria-label="Agrupando reproduções"]'),
    ).toBeNull();
    expect(track).toHaveBeenCalledTimes(1);
    const signal = track.mock.calls[0][1] as AbortSignal;
    await act(async () => vi.advanceTimersByTimeAsync(8000));
    expect(signal.aborted).toBe(true);
    expect(container.textContent).toContain(note.title);
  });
  it("keeps notes and media visible when both metadata providers fail", async () => {
    track.mockRejectedValue(new Error("Spotify offline"));
    preview.mockRejectedValue(new Error("Preview offline"));
    await render([note, first]);
    expect(preview).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain(note.title);
    expect(container.textContent).toContain(first.title);
  });
  it("progressively groups matching albums without hiding ordinary posts", async () => {
    const response = Promise.withResolvers<unknown>();
    track.mockReturnValue(response.promise);
    await render([first, note, second]);
    expect(container.querySelectorAll("[data-timeline-id]")).toHaveLength(3);
    await act(async () =>
      response.resolve({
        artists: [{ name: "Artist" }],
        album: { name: "Album" },
      }),
    );
    expect(container.querySelectorAll("[data-timeline-id]")).toHaveLength(2);
    expect(
      container.querySelector('[data-album="Album"]')?.textContent,
    ).toContain(first.title);
    expect(container.textContent).toContain(second.title);
    expect(container.textContent).toContain(note.title);
  });
  it("cancels obsolete work when the visible track set changes", async () => {
    const response = Promise.withResolvers<unknown>();
    track
      .mockReturnValueOnce(response.promise)
      .mockImplementation(() => new Promise(() => {}));
    await render([note, first]);
    const oldSignal = track.mock.calls[0][1] as AbortSignal;
    await render([note, second]);
    expect(oldSignal.aborted).toBe(true);
    await act(async () =>
      response.resolve({
        artists: [{ name: "Artist" }],
        album: { name: "Old album" },
      }),
    );
    expect(container.querySelector('[data-album="Old album"]')).toBeNull();
    expect(container.textContent).toContain(second.title);
  });
});
