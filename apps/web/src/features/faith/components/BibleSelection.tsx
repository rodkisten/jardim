import { useState } from 'react';
import { Button } from '@rodkisten/girassol/react';
import { Copy, Share2, X } from 'lucide-react';
import type { BibleSpan } from './BibleVerse';

export function BibleSelection({ spans, label, clear }: { spans: BibleSpan[]; label: string; clear: () => void }) {
  const [feedback, setFeedback] = useState('');
  const passage = label + '\n' + spans.map(s => (s.sequence === 0 ? s.verse+s.part+' ' : '') + (s.sequence === 0 ? s.text.replace(new RegExp('^\\s*'+s.verse+s.part+'(?=\\s|[^0-9])'), '') : s.text).replace(/\s+/g,' ').trim()).join('\n');
  async function copy() {
    try { await navigator.clipboard.writeText(passage); setFeedback('Copiado'); }
    catch { setFeedback('Não foi possível copiar'); }
  }
  async function share() {
    if (!navigator.share) { await copy(); return; }
    try { await navigator.share({title:label,text:passage,url:window.location.href}); }
    catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) setFeedback('Não foi possível compartilhar'); }
  }
  return <div className="sticky top-14 z-10 space-y-1 rounded-lg border border-border bg-background p-2">
    <div className="flex items-center justify-between"><span className="text-sm font-medium">{label}</span><Button variant="ghost" aria-label="Limpar seleção" onClick={clear}><X className="size-4"/></Button></div>
    <div className="flex gap-2"><Button variant="outline" disabled={!spans.length} onClick={()=>void copy()}><Copy className="size-4"/> Copiar</Button><Button variant="outline" disabled={!spans.length} onClick={()=>void share()}><Share2 className="size-4"/> Compartilhar</Button></div>
    <p className="text-xs text-muted-foreground">Somente trechos indexados · confira o original.</p>
    {feedback && <p role="status" className="text-xs">{feedback}</p>}
  </div>;
}
