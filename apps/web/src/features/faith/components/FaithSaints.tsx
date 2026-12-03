import { Card, CardContent } from '@rodkisten/girassol/react';
import { Heart } from 'lucide-react';
import { text, type FaithData } from '../../../utils/faith';
export function FaithSaints({ data }: { data?: FaithData }) {
  return (
      <Card>
        <CardContent className="space-y-3">
          <Heart className="size-5 text-primary" />
          <h2 className="font-semibold">Santos do dia</h2>
          {data?.saints.items?.length ? (
            data.saints.items.map((saint, i) => (
              <article key={i} className="space-y-2 border-t border-border pt-3">
                {typeof saint.image === 'string' && saint.image.startsWith('https://') && (
                  <img
                    src={saint.image}
                    alt={text(saint.name)}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="max-h-80 w-full rounded-xl object-contain bg-muted/30"
                  />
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
