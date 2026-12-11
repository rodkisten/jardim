import { Link } from '@tanstack/react-router';
import { BookOpen } from 'lucide-react';

const books: Record<string,string> = Object.fromEntries('Gn:genesis|Ex:exodo|Lv:levitico|Nm:numeros|Dt:deuteronomio|Js:josue|Jz:juizes|Rt:rute|1Sm:1-samuel|2Sm:2-samuel|1Rs:1-reis|2Rs:2-reis|1Cr:1-cronicas|2Cr:2-cronicas|Esd:esdras|Ne:neemias|Tb:tobias|Jt:judite|Est:ester|1Mc:1-macabeus|2Mc:2-macabeus|Jó:jo|Sl:salmos|Pr:proverbios|Ecl:eclesiastes|Ct:cantico-dos-canticos|Sb:sabedoria|Eclo:eclesiastico|Is:isaias|Jr:jeremias|Lm:lamentacoes|Br:baruc|Ez:ezequiel|Dn:daniel|Os:oseias|Jl:joel|Am:amos|Ab:abdias|Jn:jonas|Mq:miqueias|Na:naum|Hab:habacuc|Sf:sofonias|Ag:ageu|Zc:zacarias|Ml:malaquias|Mt:mateus|Mc:marcos|Lc:lucas|Jo:joao|At:atos|Rm:romanos|1Cor:1-corintios|2Cor:2-corintios|Gl:galatas|Ef:efesios|Fl:filipenses|Cl:colossenses|1Ts:1-tessalonicenses|2Ts:2-tessalonicenses|1Tm:1-timoteo|2Tm:2-timoteo|Tt:tito|Fm:filemon|Hb:hebreus|Tg:tiago|1Pd:1-pedro|2Pd:2-pedro|1Jo:1-joao|2Jo:2-joao|3Jo:3-joao|Jd:judas|Ap:apocalipse'.split('|').map(pair=>pair.normalize('NFC').split(':')));
export function lectioBiblePath(label: string) {
  const match = /(?:^|[\s(])([1-3]?\s*[\p{L}]+)\s*(\d{1,3})\s*[, :]/u.exec(label.normalize('NFC'));
  if (!match) return undefined;
  const book = books[match[1].replace(/\s/g,'')];
  if (!book || book==='salmos') return undefined;
  return '/fe/biblia/'+book+'/'+Number(match[2]);
}
export function LectioBibleLink({label}:{label:string}) {
  const path = lectioBiblePath(label);
  return <Link to={path ?? '/fe/biblia'} className="mt-2 inline-flex items-center gap-2 text-sm underline"><BookOpen className="size-4"/>{path?'Conferir capítulo na Bíblia':'Consultar Bíblia'}</Link>;
}
