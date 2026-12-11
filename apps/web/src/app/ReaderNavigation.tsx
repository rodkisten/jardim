import { useState } from 'react';
import { PanelLeft } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from '../components/ui/sheet';
import { BottomNavigation } from './BottomNavigation';

export function ReaderNavigation({pathname}:{pathname:string}) {
  const [open,setOpen] = useState(false);
  return <Sheet open={open} onOpenChange={setOpen}>
    <SheetTrigger asChild><button type="button" aria-label="Abrir navegação principal" className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-muted"><PanelLeft className="size-5"/></button></SheetTrigger>
    <SheetContent side="left" className="w-64 max-w-[85vw] p-4">
      <SheetHeader className="p-0 text-left"><SheetTitle>Jardim</SheetTitle><SheetDescription>Navegação principal</SheetDescription></SheetHeader>
      <BottomNavigation pathname={pathname} editing={false} rail onNavigate={()=>setOpen(false)}/>
    </SheetContent>
  </Sheet>;
}
