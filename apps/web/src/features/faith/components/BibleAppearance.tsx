import { Button } from '@rodkisten/girassol/react';
import { Settings2 } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '../../../components/ui/sheet';

import { readerDefaults, type ReaderPreferences } from '../../../utils/reader-preferences';
export type ReadingAppearance = ReaderPreferences;
export const defaultAppearance = readerDefaults;

export function BibleAppearance({ value, onChange }: { value: ReadingAppearance; onChange: (value: ReadingAppearance) => void }) {
  return <Sheet>
    <SheetTrigger asChild><Button variant="ghost" aria-label="Aparência da leitura"><Settings2 className="size-5" /></Button></SheetTrigger>
    <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-xl p-4">
      <SheetHeader><SheetTitle>Aparência</SheetTitle><SheetDescription>Personalize a leitura.</SheetDescription></SheetHeader>
      <div className="space-y-2"><p className="text-sm font-medium">Diagramação</p><div className="grid grid-cols-2 gap-2">{(['verses','continuous'] as const).map(layout=><Button key={layout} variant="outline" aria-pressed={value.layout===layout} className="aria-pressed:bg-muted" onClick={()=>onChange({...value,layout})}>{layout==='verses'?'Versículos separados':'Texto corrido'}</Button>)}</div></div>
      <div className="space-y-2"><p className="text-sm font-medium">Navegação</p><div className="grid grid-cols-2 gap-2">{(['chapter','infinite'] as const).map(navigation=><Button key={navigation} variant="outline" aria-pressed={value.navigation===navigation} className="aria-pressed:bg-muted" onClick={()=>onChange({...value,navigation})}>{navigation==='chapter'?'Por capítulo':'Leitura infinita'}</Button>)}</div></div>
      <label className="grid gap-2 text-sm">Tamanho do texto · {value.size}px<input type="range" min={14} max={28} value={value.size} onChange={e=>onChange({...value,size:Number(e.target.value)})} /></label>
      <div className="grid grid-cols-2 gap-2">{(['editorial','sans'] as const).map(font=><Button key={font} variant="outline" aria-pressed={value.font===font} className="aria-pressed:bg-muted" onClick={()=>onChange({...value,font})}>{font==='editorial'?'Serifada':'Sans-serif'}</Button>)}</div>
      <div className="grid grid-cols-3 gap-2">{[1.4,1.7,1.9].map((leading,i)=><Button key={leading} variant="outline" aria-pressed={value.leading===leading} className="aria-pressed:bg-muted" onClick={()=>onChange({...value,leading})}>{['Compacto','Normal','Amplo'][i]}</Button>)}</div>
      <div className="grid grid-cols-2 gap-2">{(['system','graphite','sepia','ivory','oled'] as const).map(paper=><Button key={paper} variant="outline" aria-pressed={value.paper===paper} onClick={()=>onChange({...value,paper})}>{({system:'Sistema',graphite:'Grafite',sepia:'Sépia',ivory:'Claro',oled:'OLED'})[paper]}</Button>)}</div>
      <p className="rounded-lg bg-muted p-4" style={{fontSize:value.size,lineHeight:value.leading,fontFamily:value.font!=='sans'?'Georgia, serif':'inherit'}}>O Senhor é meu pastor, nada me falta.</p>
      <Button variant="ghost" onClick={()=>onChange(defaultAppearance)}>Restaurar padrão</Button>
    </SheetContent>
  </Sheet>;
}
