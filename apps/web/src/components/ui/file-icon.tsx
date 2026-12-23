import type { SVGProps } from "react";
import { FileIcon as SymbolsFileIcon } from "@react-symbols/icons/utils";

export interface FileIconProps extends SVGProps<SVGSVGElement> {
  path: string;
}

export function FileIcon({
  path,
  className = "size-4 shrink-0",
  ...props
}: FileIconProps) {
  const fileName = path.split(/[\\/]/).filter(Boolean).pop() || path;

  return (
    <SymbolsFileIcon
      {...props}
      fileName={fileName}
      autoAssign
      className={className}
      aria-hidden="true"
      focusable="false"
    />
  );
}
