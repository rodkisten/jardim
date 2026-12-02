import 'fake-indexeddb/auto';
import { expect,test } from 'vitest';
import { GardenDB } from '../packages/local-db/src/index';
test('publication retries commit exactly one memory and delivery operation',async()=>{
 const db=new GardenDB('publication-'+crypto.randomUUID());
 try {
 const input={title:'Hoje',body:'Memória',tags:[]};
 const key=crypto.randomUUID();
 const [a,b]=await Promise.all([db.plant(input,[],key),db.plant(input,[],key)]);
 expect(a.id).toBe(b.id);
 expect(await db.memories.count()).toBe(1);
 expect(await db.outbox.count()).toBe(1);
 expect((await db.plant(input,[],key)).id).toBe(a.id);
 } finally {await db.delete();}
});
