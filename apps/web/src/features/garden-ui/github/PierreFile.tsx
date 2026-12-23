import { memo, useMemo } from "react";
import type { CodeViewProps } from "@pierre/diffs/react";
import { PierreCodeView } from "./PierreCodeView";
import { shouldUsePierreWorkers } from "./pierre-policy";

interface Props {
  filename: string;
  contents: string;
  wrap: boolean;
  expanded: boolean;
}

type NativeItems = NonNullable<CodeViewProps<undefined, undefined>["items"]>;

const PierreFile = memo(function PierreFile({
  filename,
  contents,
  wrap,
  expanded,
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
      wrap={wrap}
      expanded={expanded}
      workers={workers}
    />
  );
});

export default PierreFile;
