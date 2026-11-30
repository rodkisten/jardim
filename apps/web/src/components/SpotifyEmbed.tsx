import { useEffect,useRef,useState } from 'react';
import { loadSpotifyEmbedApi,spotifyUri } from '../utils/spotify-embed';
import { embedUrl } from '../utils/cultural-link';
export function SpotifyEmbed({value}:{value:string}) {
  const uri = spotifyUri(value);
  const host = useRef<HTMLDivElement>(null);
  const [active,setActive] = useState(false);
  const [failed,setFailed] = useState(false);
  const height = uri?.startsWith('spotify:track:') ? 152 : 352;
  useEffect(() => {
    if (!active || !uri || !host.current) return;
    let disposed = false;
    let controller: {destroy():void} | undefined;
    const root = host.current;
    const target = document.createElement('div');
    root.append(target);
    const timeout = window.setTimeout(()=>{if (!disposed) setFailed(true);},15000);
    void loadSpotifyEmbedApi().then(api => {
      if (disposed) return;
      api.createController(target,{uri,width:'100%',height},instance=>{
        if (disposed) { instance.destroy(); return; }
        controller = instance;
        window.clearTimeout(timeout);
      });
    }).catch(()=>{if (!disposed) setFailed(true);});
    return () => { disposed = true; window.clearTimeout(timeout); controller?.destroy(); root.replaceChildren(); };
  },[active,uri,height]);
  if (!uri) return null;
  return <div className="space-y-2 overflow-hidden rounded-xl border border-border p-2">
    {!active ? <button type="button" className="w-full rounded-lg bg-muted p-3 text-sm font-medium" onClick={()=>{setFailed(false);setActive(true);}}>Carregar player Spotify</button> : <><div ref={host} hidden={failed}/>{failed && <iframe title="Spotify" src={embedUrl(value)} className="w-full rounded-lg" height={height} allow="encrypted-media; fullscreen; picture-in-picture" loading="lazy"/>}<button type="button" className="text-xs text-muted-foreground underline" onClick={()=>setActive(false)}>Fechar player</button></>}
    <a href={value} target="_blank" rel="noopener noreferrer" className="block text-xs text-primary underline">Abrir no Spotify</a>
  </div>;
}
