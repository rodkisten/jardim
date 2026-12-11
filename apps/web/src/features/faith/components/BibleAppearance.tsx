import { Button } from '@rodkisten/girassol/react';
import { Settings2 } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '../../../components/ui/sheet';

export type ReadingAppearance = { size: number; leading: number; serif: boolean };
export const defaultAppearance: ReadingAppearance = { size: 18, leading: 1.65, serif: true };

export function BibleAppearance({ value, onChange }: { value: ReadingAppearance; onChange: (value: ReadingAppearance) => void }) {
  return <Sheet>
    <SheetTrigger asChild><Button variant="ghost" aria-label="Aparência da leitura"><Settings2 className="size-5" /></Button></SheetTrigger>
    <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-xl p-4">
      <SheetHeader><SheetTitle>Aparência</SheetTitle><SheetDescription>Personalize a leitura.</SheetDescription></SheetHeader>
      <label className="grid gap-2 text-sm">Tamanho do texto · {value.size}px<input type="range" min={14} max={28} value={value.size} onChange={e=>onChange({...value,size:Number(e.target.value)})} /></label>
      <div className="grid grid-cols-2 gap-2">{[true,false].map(serif=><Button key={String(serif)} variant="outline" aria-pressed={value.serif===serif} className="aria-pressed:bg-muted" onClick={()=>onChange({...value,serif})}>{serif?'Serifada':'Sans-serif'}</Button>)}</div>
      <div className="grid grid-cols-3 gap-2">{[1.35,1.65,1.9].map((leading,i)=><Button key={leading} variant="outline" aria-pressed={value.leading===leading} className="aria-pressed:bg-muted" onClick={()=>onChange({...value,leading})}>{['Compacto','Normal','Amplo'][i]}</Button>)}</div>
      <p className="rounded-lg bg-muted p-4" style={{fontSize:value.size,lineHeight:value.leading,fontFamily:value.serif?'Georgia, serif':'inherit'}}>O Senhor é meu pastor, nada me falta.</p>
      <Button variant="ghost" onClick={()=>onChange(defaultAppearance)}>Restaurar padrão</Button>
    </SheetContent>
  </Sheet>;
}
