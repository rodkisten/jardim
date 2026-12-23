export function GitHubRawDiff({
  patch,
  wrap,
}: {
  patch: string;
  wrap: boolean;
}) {
  return (
    <pre
      className={
        wrap
          ? "m-0 whitespace-pre-wrap break-all p-3 font-mono text-xs leading-relaxed"
          : "m-0 overflow-x-auto whitespace-pre p-3 font-mono text-xs leading-relaxed"
      }
    >
      {patch}
    </pre>
  );
}
