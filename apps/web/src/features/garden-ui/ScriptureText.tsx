import { HashtagText } from "../../components/Hashtag";
import { scanScriptureReferences } from "../faith/pages/scripture-scanner";
import { ScriptureInline } from "./ScriptureInline";

export function ScriptureText({ text }: { text: string }) {
  const matches = scanScriptureReferences(text);
  let cursor = 0;
  return (
    <>
      {matches.map(({ start, end, label }) => {
        const prefix = text.slice(cursor, start);
        cursor = end;
        return (
          <span key={start}>
            <HashtagText text={prefix} />
            <ScriptureInline label={label} />
          </span>
        );
      })}
      <HashtagText text={text.slice(cursor)} />
    </>
  );
}
