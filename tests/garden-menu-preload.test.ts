import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBlockMenuEntries } from "../apps/web/src/features/editor/components/block-menu-entries";
import { preloadGardenWidget } from "../apps/web/src/features/garden-ui/lazy-widgets";

vi.mock(import("../apps/web/src/features/garden-ui/lazy-widgets"), () => ({
  preloadGardenWidget: vi.fn(),
}));

describe("Garden template preload", () => {
  beforeEach(() => vi.clearAllMocks());

  it("preloads the widget type that the selected template inserts, without editing on intent", () => {
    const run = vi.fn();
    const insertContent = vi.fn(
      (_content: { content: { text: string }[] }) => ({ run }),
    );
    const chain = vi.fn(() => ({ focus: () => ({ insertContent }) }));
    const editor = { chain } as unknown as Parameters<
      typeof createBlockMenuEntries
    >[0];
    const [chart] = createBlockMenuEntries(
      editor,
      [],
      "garden · dados · grafico",
    );

    expect(preloadGardenWidget).not.toHaveBeenCalled();
    expect(chart?.preload).toBeTypeOf("function");
    chart!.preload!();
    expect(preloadGardenWidget).toHaveBeenCalledExactlyOnceWith("chart");
    expect(chain).not.toHaveBeenCalled();

    chart!.run();
    const inserted = insertContent.mock.calls[0]?.[0].content[0]?.text;
    expect(JSON.parse(inserted!).type).toBe("chart");
    expect(run).toHaveBeenCalledOnce();
  });

  it("does not expose preload handlers on disabled Overview parts or ordinary blocks", () => {
    const editor = {} as Parameters<typeof createBlockMenuEntries>[0];
    const entries = createBlockMenuEntries(editor, [], "");
    const planned = entries.filter((entry) => entry.disabled);
    expect(planned.length).toBeGreaterThan(0);
    expect(planned.every((entry) => entry.preload === undefined)).toBe(true);
    const text = entries.find((entry) => entry.label === "Texto");
    expect(text).toBeDefined();
    expect(text?.preload).toBeUndefined();
    expect(preloadGardenWidget).not.toHaveBeenCalled();
  });
});
