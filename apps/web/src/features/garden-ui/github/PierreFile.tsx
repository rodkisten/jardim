import { memo, useMemo } from "react";
import type { CodeViewProps } from "@pierre/diffs/react";
import { PierreCodeView } from "./PierreCodeView";
import { shouldUsePierreWorkers } from "./pierre-policy";
import type { PierreNavigationMemory } from "./pierre-navigation-memory";

interface Props {
  filename: string;
  contents: string;
  wrap: boolean;
  expanded: boolean;
  navigationMemory: PierreNavigationMemory;
  navigationKey: string;
}

type NativeItems = NonNullable<CodeViewProps<undefined, undefined>["items"]>;

const PierreFile = memo(function PierreFile({
  filename,
  contents,
  wrap,
  expanded,
  navigationMemory,
  navigationKey,
}: Props) {
  const items = useMemo<NativeItems>(
    () => [
      {
        id: filename,
        type: "file",
        file: {
          name: filename,
          contents,
        },
      },
    ],
    [filename, contents],
  );

  const workers = useMemo(() => shouldUsePierreWorkers(contents), [contents]);

  return (
    <PierreCodeView
      items={items}
      symbolSource={{ filename, contents }}
      wrap={wrap}
      expanded={expanded}
      workers={workers}
      navigationMemory={navigationMemory}
      navigationKey={navigationKey}
    />
  );
});

export default PierreFile;
