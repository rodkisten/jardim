import type { ComponentProps } from 'react';
import { cn } from 'cn';
import './timeline-presence.css';

export function TimelineMotion({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={cn('jardim-timeline-presence', className)} />;
}
