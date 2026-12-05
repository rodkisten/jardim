import { GardenProperties } from './GardenProperties';
import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import { GardenWidget } from './GardenWidget';
import { parseGardenBlock } from './schema';
import { readTheme } from './GardenMarkdown';
import { Button } from '../../components/ui/button';

function Preview({source,save}:{source:string;save:(value:string)=>void}) {
  const [editing,setEditing]=useState(false);
  const [json,setJson]=useState(false);
  const [draft,setDraft]=useState(source);
  const valid = parseGardenBlock(draft).ok || readTheme(draft)?.success;
  return <div className="not-prose space-y-2 font-sans">
    {readTheme(source)?.success ? <p className="text-xs text-muted-foreground">Tema dos componentes</p> : <GardenWidget source={editing && valid ? draft : source}/>}
    {editing ? <div className="space-y-2"><Button type="button" variant="ghost" size="sm" onClick={()=>setJson(v=>!v)}>{json?'Formulário':'JSON'}</Button>{json || readTheme(draft)?.success ? <textarea aria-label="Propriedades do componente" className="min-h-40 w-full rounded-md border border-border bg-background p-2 font-mono text-base" value={draft} onChange={e=>setDraft(e.target.value)}/> : <GardenProperties source={draft} onChange={setDraft}/>}<Button type="button" size="sm" disabled={!valid} onClick={()=>{save(draft);setEditing(false);}}>Aplicar</Button><Button type="button" variant="ghost" size="sm" onClick={()=>setEditing(false)}>Cancelar</Button></div> : <Button type="button" variant="ghost" size="sm" onClick={()=>{setDraft(source);setEditing(true);}}>Editar componente</Button>}
  </div>;
}

export const GardenCodeViews = Extension.create({
  name:'gardenCodeViews',
  addProseMirrorPlugins(){
    return [new Plugin({props:{nodeViews:{codeBlock(node,view,getPos){
      const dom=document.createElement('div');
      if(node.attrs.language !== 'garden'){
        const pre=document.createElement('pre');
        const code=document.createElement('code');
        pre.append(code);dom.append(pre);
        return {dom,contentDOM:code,update(next){return next.type===node.type && next.attrs.language===node.attrs.language;}};
      }
      dom.contentEditable='false';
      const root=createRoot(dom);
      let current=node;
      const render=()=>root.render(<Preview key={current.textContent} source={current.textContent} save={value=>{
        const pos=getPos();
        if(typeof pos!=='number'||!view.editable)return;
        view.dispatch(view.state.tr.insertText(value,pos+1,pos+current.nodeSize-1));
      }}/>);
      render();
      return {dom,update(next){if(next.type!==current.type || next.attrs.language!=='garden')return false;current=next;render();return true;},stopEvent(){return true;},ignoreMutation(){return true;},destroy(){queueMicrotask(()=>root.unmount());}};
    }}}})];
  }
});
