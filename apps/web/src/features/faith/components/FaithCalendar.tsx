import { Card, CardContent } from '@rodkisten/girassol/react';
import { CalendarDays } from 'lucide-react';
import { text, type FaithData } from '../../../utils/faith';
export function FaithCalendar({ data }: { data?: FaithData }) {
  return (
      <Card>
        <CardContent className="space-y-2">
          <CalendarDays className="size-5 text-primary" />
          <h2 className="font-semibold">Calendário litúrgico</h2>
          <p>{text(data?.calendar.celebration) || 'Celebração indisponível'}</p>
          <p className="text-sm text-muted-foreground">
            {text(data?.calendar.liturgicalSeason)} {text(data?.calendar.color)}
          </p>
        </CardContent>
      </Card>
  );
}
