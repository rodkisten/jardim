import { audioExtension, downloadVoiceDiagnostic } from "./voiceDiagnostics";

function crc32(bytes: Uint8Array) {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ -1) >>> 0;
}

export async function exportVoiceAnalysis(id: string, processed: Blob, raw?: Blob, settings?: Record<string, unknown>) {
  const entries = [{name:"processed."+audioExtension(processed),blob:processed}];
  if (raw?.size) entries.push({name:"raw."+audioExtension(raw),blob:raw});
  entries.push({name:"settings.json",blob:new Blob([JSON.stringify({id,rawAvailable:Boolean(raw?.size),settings:settings??null},null,2)],{type:"application/json"})});
  const parts: BlobPart[] = [], directory: BlobPart[] = [];
  let offset = 0, centralSize = 0;
  for (const entry of entries) {
    const name = new TextEncoder().encode(entry.name);
    const data = new Uint8Array(await entry.blob.arrayBuffer());
    const crc = crc32(data);
    const local = new Uint8Array(30+name.length), l = new DataView(local.buffer);
    l.setUint32(0,0x04034b50,true); l.setUint16(4,20,true); l.setUint16(12,33,true); l.setUint32(14,crc,true); l.setUint32(18,data.length,true); l.setUint32(22,data.length,true); l.setUint16(26,name.length,true); local.set(name,30);
    const central = new Uint8Array(46+name.length), c = new DataView(central.buffer);
    c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint16(14,33,true); c.setUint32(16,crc,true); c.setUint32(20,data.length,true); c.setUint32(24,data.length,true); c.setUint16(28,name.length,true); c.setUint32(42,offset,true); central.set(name,46);
    parts.push(local,data); directory.push(central); offset += local.length+data.length; centralSize += central.length;
  }
  const end = new Uint8Array(22), e = new DataView(end.buffer);
  e.setUint32(0,0x06054b50,true); e.setUint16(8,entries.length,true); e.setUint16(10,entries.length,true); e.setUint32(12,centralSize,true); e.setUint32(16,offset,true);
  downloadVoiceDiagnostic(new Blob([...parts,...directory,end],{type:"application/zip"}),id+"-analysis.zip");
}
