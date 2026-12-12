import { Card, CardContent } from "@rodkisten/girassol/react";
import { Heart } from "lucide-react";
import { SaintArtwork } from "./SaintArtwork";
import { text, type FaithData } from "../../../utils/faith";
export function FaithSaints({ data }: { data?: FaithData }) {
  return (
    <Card>
      <CardContent className="space-y-3">
        <Heart className="size-5 text-primary" />
        <h2 className="font-semibold">Santos do dia</h2>
        {data?.saints.items?.length ? (
          data.saints.items.map((saint, i) => (
            <article key={i} className="space-y-2 border-t border-border pt-3">
              {saint.artwork && (
                <SaintArtwork
                  date={data?.date ?? ""}
                  index={i}
                  original={saint.artwork.url}
                  alt={text(saint.name)}
                  className="max-h-80 w-full rounded-xl object-contain bg-muted/30"
                />
              )}
              {saint.artwork && (
                <a
                  href={saint.artwork.page}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-muted-foreground"
                >
                  {saint.artwork.credit} · {saint.artwork.license} · Wikimedia
                  Commons
                </a>
              )}
              {saint.sourceUrl && (
                <a
                  href={saint.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block text-sm text-primary"
                >
                  Biografia e oração · Canção Nova
                </a>
              )}
              <h3 className="jardim-editorial text-2xl">{text(saint.name)}</h3>
              <p className="whitespace-pre-wrap font-serif text-lg leading-relaxed">
                {text(saint.biography)}
              </p>
              {text(saint.prayer) && (
                <details>
                  <summary>Oração</summary>
                  <p className="text-sm">{text(saint.prayer)}</p>
                </details>
              )}
            </article>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">
            Santos indisponíveis neste ambiente ou data.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
