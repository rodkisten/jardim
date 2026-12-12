import {
  act,
  Suspense,
  useState,
  type ComponentProps,
  type ReactElement,
} from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BlockMenu } from "../src/features/editor/components/BlockMenu";
import * as lazyWidgets from "../src/features/garden-ui/lazy-widgets";
import { GardenWidget } from "../src/features/garden-ui/GardenWidget";
import { lazyWithPreload } from "../src/features/garden-ui/lazy-with-preload";
import { WidgetErrorBoundary } from "../src/features/garden-ui/WidgetErrorBoundary";
import {
  createGardenBlock,
  gardenTemplates,
} from "../src/features/garden-ui/catalog";
import type { GardenBlock } from "../src/features/garden-ui/schema";

const chartImport = vi.hoisted(() => Promise.withResolvers<void>());
const chartRequested = vi.hoisted(() => vi.fn());
const editorState = vi.hoisted(() => vi.fn());
const terminalError = new Error("Terminal could not render");
let terminalFails: boolean;

vi.mock(import("../src/features/garden-ui/Chart"), async () => {
  chartRequested();
  await chartImport.promise;
  return {
    Chart: ({ block }) => {
      const [count, setCount] = useState(0);
      return (
        <button onClick={() => setCount(count + 1)}>
          {block.title}: {count}
        </button>
      );
    },
  };
});

vi.mock(import("../src/features/garden-ui/TerminalWidget"), () => ({
  TerminalWidget: ({ block }) => {
    if (terminalFails) throw terminalError;
    return <p>{block.title}</p>;
  },
}));

vi.mock(import("@tiptap/react"), () => ({
  useEditorState: editorState as typeof import("@tiptap/react").useEditorState,
}));
vi.mock(import("../src/features/editor/components/BlockActions"), () => ({
  BlockActions: () => <></>,
}));

// Avoid initializing local storage and cloud sync for unrelated interactive widgets.
vi.mock(import("../src/features/garden-ui/Interactive"), () => ({
  Interactive: () => <></>,
}));

function source(type: GardenBlock["type"], title: string) {
  const template = gardenTemplates.find((entry) => entry.block.type === type)!;
  return JSON.stringify({ ...createGardenBlock(template), title });
}

function trackViewport() {
  const observed: {
    notify: (isIntersecting: boolean) => void;
    observe: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    options?: IntersectionObserverInit;
  }[] = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe = vi.fn();
      disconnect = vi.fn();
      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        observed.push({
          notify: (isIntersecting) =>
            callback(
              [{ isIntersecting } as IntersectionObserverEntry],
              this as unknown as IntersectionObserver,
            ),
          observe: this.observe,
          disconnect: this.disconnect,
          options,
        });
      }
    },
  );
  return observed;
}

describe("progressive Garden rendering", () => {
  let container: HTMLDivElement;
  let root: Root;
  const onCaughtError = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    terminalFails = false;
    onCaughtError.mockClear();
    container = document.createElement("div");
    document.querySelector("body")!.appendChild(container);
    root = createRoot(container, { onCaughtError });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("activates a deferred widget near the viewport, then retains it when it leaves", async () => {
    const observed = trackViewport();
    await act(async () => {
      root.render(
        <>
          <GardenWidget source={source("chart", "Monthly chart")} />
          <GardenWidget source={source("metric", "Published entries")} />
        </>,
      );
    });
    expect(container.textContent).toContain("Published entries");
    expect(
      container.querySelector('[role="status"][aria-busy="true"]')?.textContent,
    ).toContain("Carregando componente");
    expect(container.textContent).not.toContain("Monthly chart");
    expect(chartRequested).not.toHaveBeenCalled();
    expect(observed).toHaveLength(1);
    const [viewport] = observed;
    expect(viewport.options?.rootMargin).toBe("320px");
    expect(viewport.observe).toHaveBeenCalledWith(
      container.querySelector('[role="status"]')?.parentElement,
    );

    await act(async () => viewport.notify(false));
    expect(viewport.disconnect).not.toHaveBeenCalled();
    expect(container.querySelector('[role="status"]')).not.toBeNull();

    await act(async () => viewport.notify(true));
    expect(viewport.disconnect).toHaveBeenCalled();
    expect(
      container.querySelector('[role="status"][aria-busy="true"]'),
    ).not.toBeNull();
    await act(async () => {
      chartImport.resolve();
      await vi.dynamicImportSettled();
    });
    const chart = container.querySelector("button")!;
    expect(chart.textContent).toBe("Monthly chart: 0");
    expect(container.querySelector('[role="status"]')).toBeNull();

    await act(async () => chart.click());
    await act(async () => viewport.notify(false));
    expect(container.querySelector("button")?.textContent).toBe(
      "Monthly chart: 1",
    );
    expect(observed).toHaveLength(1);
  });

  it("renders a deferred widget when IntersectionObserver is unavailable", async () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    await act(async () => {
      root.render(
        <GardenWidget source={source("code", "Code without observer")} />,
      );
    });
    await act(async () => {
      await vi.dynamicImportSettled();
    });
    expect(container.querySelector("pre code")?.textContent).toBe(
      'console.log("Olá");',
    );
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it("can mount a widget after an earlier speculative import exhausted its retries", async () => {
    const failure = new Error("Failed to fetch the widget chunk");
    const load = vi
      .fn<() => Promise<{ default: () => ReactElement }>>()
      .mockRejectedValue(failure);
    const { Component, preload } = lazyWithPreload(load);
    await expect(preload()).rejects.toBe(failure);

    load.mockResolvedValue({ default: () => <p>Recovered widget</p> });
    await act(async () => {
      root.render(
        <WidgetErrorBoundary>
          <Suspense fallback={<p>Loading</p>}>
            <Component />
          </Suspense>
        </WidgetErrorBoundary>,
      );
    });
    expect(load).toHaveBeenCalledTimes(4);
    expect(container.textContent).toBe("Recovered widget");
  });

  it("isolates a failed widget and retries it without remounting its sibling", async () => {
    terminalFails = true;
    await act(async () => {
      root.render(
        <>
          <GardenWidget source={source("terminal", "Build output")} />
          <GardenWidget source={source("metric", "Published entries")} />
        </>,
      );
    });
    await act(async () => {
      await vi.dynamicImportSettled();
    });
    expect(onCaughtError).toHaveBeenCalledWith(
      terminalError,
      expect.anything(),
    );
    const sibling = container.querySelector(".garden-ui-kpi");
    expect(sibling?.textContent).toBe("12");
    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(
      "Não foi possível carregar este componente.",
    );
    const retry = alert?.querySelector("button");
    expect(retry?.textContent).toBe("Tentar novamente");

    terminalFails = false;
    await act(async () => retry!.click());
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(container.textContent).toContain("Build output");
    expect(container.querySelector(".garden-ui-kpi")).toBe(sibling);
  });
});

describe("BlockMenu preload intent", () => {
  let container: HTMLDivElement;
  let editorDom: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    editorDom = document.createElement("div");
    document.querySelector("body")!.appendChild(container);
    document.querySelector("body")!.appendChild(editorDom);
    root = createRoot(container);
    editorState.mockReturnValue({
      query: "garden · devtools · terminal",
      from: 1,
      to: 3,
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    editorDom.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function openMenu() {
    const chain = {
      focus: vi.fn().mockReturnThis(),
      deleteRange: vi.fn().mockReturnThis(),
      insertContent: vi.fn().mockReturnThis(),
      run: vi.fn(),
    };
    const editor = {
      view: { dom: editorDom },
      chain: () => chain,
    } as unknown as ComponentProps<typeof BlockMenu>["editor"];
    const preload = vi
      .spyOn(lazyWidgets, "preloadGardenWidget")
      .mockImplementation(() => {});
    await act(async () =>
      root.render(<BlockMenu editor={editor} attachments={[]} />),
    );
    const option = document.querySelector<HTMLButtonElement>(
      '[aria-label="Inserir bloco"] button',
    );
    expect(option?.textContent).toContain("Terminal");
    expect(preload).not.toHaveBeenCalled();
    return { option: option!, chain, preload };
  }

  it.each(["focus", "pointer down"])(
    "preloads on %s without inserting",
    async (intent) => {
      const { option, chain, preload } = await openMenu();
      await act(async () => {
        if (intent === "focus") option.focus();
        else
          option.dispatchEvent(
            new PointerEvent("pointerdown", { bubbles: true }),
          );
      });
      expect(preload).toHaveBeenCalledExactlyOnceWith("terminal");
      expect(chain.insertContent).not.toHaveBeenCalled();
      expect(chain.deleteRange).not.toHaveBeenCalled();
    },
  );

  it("preloads before inserting when Enter is pressed in the editor", async () => {
    const { chain, preload } = await openMenu();
    await act(async () => {
      editorDom.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    expect(preload).toHaveBeenCalledExactlyOnceWith("terminal");
    expect(chain.insertContent).toHaveBeenCalledOnce();
    expect(preload.mock.invocationCallOrder[0]).toBeLessThan(
      chain.insertContent.mock.invocationCallOrder[0]!,
    );
  });
});
