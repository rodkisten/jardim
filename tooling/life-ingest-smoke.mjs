import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { timeline, fingerprintFile } from "../apps/web/src/features/life/ingest/google-timeline.ts";
const signal = new AbortController().signal;
async function parse(value) {
  const all = [];
  for await (const row of timeline(new Blob([JSON.stringify(value)]),signal)) all.push(...row.items);
  return all;
}
let stage = "parser";
try {
  const legacy = await parse({locations:[{latitudeE7:-230000000,longitudeE7:-460000000,timestampMs:"1700000000000",accuracy:5},{latitudeE7:9999999999}]});
  assert.equal(legacy[0].lat,-23);
  assert.equal(legacy[0].lon,-46);
  assert.equal(legacy[0].provenance,"observed");
  assert.equal(legacy[1],null);
  const modern = await parse({semanticSegments:[{startTime:"2025-01-01T10:00:00-03:00",endTime:"2025-01-01T11:00:00-03:00",visit:{topCandidate:{placeLocation:{latLng:"-23.1°, -46.2°"}}}}]});
  assert.equal(modern[0].kind,"visit");
  assert.equal(modern[0].at,"2025-01-01T13:00:00.000Z");
  assert.equal(modern[0].offset,"-03:00");
  const root=await parse([{latitude:1,longitude:2,timestamp:1700000000000}]);
  assert.equal(root[0].lon,2);
  await assert.rejects(async()=>{for await(const _ of timeline(new Blob(['{"locations":[{"latitude":1}']),signal)) {}});
  const cancel=new AbortController(); cancel.abort();
  await assert.rejects(async()=>{for await(const _ of timeline(new Blob(["[]"]),cancel.signal)) {}});
  const file=new Blob(["[1,2,3]"]);
  assert.equal(await fingerprintFile(file,signal,()=>{}),await fingerprintFile(file,signal,()=>{}));
  console.log("PASS: modern, legacy E7, decimal, offsets, malformed JSON, cancellation and stable fingerprint");
  stage="Neon authentication";
  const connection=process.env.NEON_DATABASE_URL;
  assert.ok(connection);
  const url=new URL(connection);
  assert.equal(decodeURIComponent(url.username),"jardim_sync_app");
  assert.equal(url.pathname,"/jardim_insights");
  assert.ok(url.hostname.endsWith(".neon.tech"));
  const owner="ingest-diagnostic-"+randomUUID();
  const fingerprint=createHash("sha256").update(owner).digest("hex");
  const query = (query,params=[])=>({query,params});
  const context=query("select set_config('jardim.owner_id',$1,true),set_config('jardim.ingest_diagnostic',$2,true)",[owner,fingerprint]);
  async function request(queries) {
    return fetch("https://"+url.hostname+"/sql",{method:"POST",headers:{"Content-Type":"application/json","Neon-Connection-String":connection,"Neon-Raw-Text-Output":"false","Neon-Array-Mode":"false"},body:JSON.stringify({queries}),signal:AbortSignal.timeout(30000)});
  }
  stage="PostGIS, receipts, RLS and atomic checkpoints";
  const response=await request([context,query("DO $$\nDECLARE\n f text:=current_setting('jardim.ingest_diagnostic');\n own text:=current_setting('jardim.owner_id');\n p jsonb:='[{\"kind\":\"point\",\"lat\":-23,\"lon\":-46,\"at\":\"2025-01-01T00:00:00Z\",\"provenance\":\"observed\"},null]'::jsonb;\n c jsonb; replay jsonb; n bigint;\nBEGIN\n c:=jardim.life_ingest_batch(f,0,p,false);\n IF c->>'cursor' IS DISTINCT FROM '2' OR c->>'valid' IS DISTINCT FROM '1' OR c->>'invalid' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'checkpoint'; END IF;\n replay:=jardim.life_ingest_batch(f,0,p,false);\n IF replay IS DISTINCT FROM c THEN RAISE EXCEPTION 'replay'; END IF;\n IF jardim.life_ingest_batch(f,0,'[null]'::jsonb,false) IS NOT NULL THEN RAISE EXCEPTION 'receipt conflict'; END IF;\n IF jardim.life_ingest_batch(f,3,p,false) IS NOT NULL THEN RAISE EXCEPTION 'cursor conflict'; END IF;\n BEGIN\n  PERFORM jardim.life_ingest_batch(f,2,'[{\"kind\":\"point\",\"lat\":1,\"lon\":2,\"at\":\"2025-01-01T00:00:00Z\",\"provenance\":\"observed\"},{\"kind\":\"point\",\"lat\":99,\"lon\":0,\"at\":\"2025-01-01T00:00:00Z\",\"provenance\":\"observed\"}]'::jsonb,false);\n  RAISE EXCEPTION USING ERRCODE='P7999',MESSAGE='invalid batch accepted';\n EXCEPTION WHEN OTHERS THEN IF SQLSTATE='P7999' THEN RAISE; END IF; END;\n SELECT count(*) INTO n FROM jardim.life_geo_observations;\n IF n<>1 THEN RAISE EXCEPTION 'batch was not atomic'; END IF;\n SELECT count(*) INTO n FROM jardim.life_ingest_sources WHERE cursor=2;\n IF n<>1 THEN RAISE EXCEPTION 'checkpoint was not atomic'; END IF;\n c:=jardim.life_ingest_batch(f,2,p,true);\n IF c->>'cursor' IS DISTINCT FROM '4' OR c->>'duplicates' IS DISTINCT FROM '1' OR c->>'complete' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'resume/dedup'; END IF;\n SELECT count(*) INTO n FROM jardim.life_geo_observations WHERE public.ST_DWithin(location,public.ST_SetSRID(public.ST_MakePoint(-46,-23),4326)::public.geography,10);\n IF n<>1 THEN RAISE EXCEPTION 'PostGIS query'; END IF;\n PERFORM set_config('jardim.owner_id',own||'-other',true);\n SELECT count(*) INTO n FROM jardim.life_geo_observations;\n IF n<>0 THEN RAISE EXCEPTION 'owner isolation'; END IF;\n SELECT count(*) INTO n FROM jardim.life_ingest_sources;\n IF n<>0 THEN RAISE EXCEPTION 'checkpoint isolation'; END IF;\n RAISE EXCEPTION USING ERRCODE='P7001',MESSAGE='geo assertions passed; rollback';\nEND $$")]);
  assert.ok(!response.ok);
  const error=await response.json();
  console.log("SQLSTATE:",/^[A-Z0-9]{5}$/.test(error.code??"")?error.code:"unavailable");
  if (error.code !== "P7001") console.log("SQL diagnostic:", {position: typeof error.position === "string" && /^\d+$/.test(error.position) ? error.position : undefined, syntaxToken: typeof error.message === "string" ? error.message.match(/syntax error at or near "([A-Za-z_.$]+)"/)?.[1] : undefined});
  assert.equal(error.code,"P7001");
  stage="rollback verification";
  const check=await request([context,query("select (select count(*)::int from jardim.life_ingest_sources) as sources,(select count(*)::int from jardim.life_geo_observations) as observations")]);
  assert.ok(check.ok);
  const data=await check.json();
  assert.deepEqual(data.results[1].rows[0],{sources:0,observations:0});
  console.log("PASS: real PostGIS ST_DWithin, PostgreSQL checkpoint, replay, dedup, atomic rollback, RLS and cleanup");
  stage="committed persistence and recovery";
  const sample=JSON.stringify([{kind:"point",lat:1,lon:2,at:"2025-01-01T00:00:00Z",provenance:"observed"}]);
  try {
    const committed=await request([context,query("select jardim.life_ingest_batch($1,0,$2::jsonb,false) as checkpoint",[fingerprint,sample])]);
    assert.ok(committed.ok);
    assert.equal((await committed.json()).results[1].rows[0].checkpoint.cursor,1);
    const read=await request([context,query("select cursor::int as cursor from jardim.life_ingest_sources where fingerprint=$1",[fingerprint]),query("select count(*)::int as count from jardim.life_geo_observations")]);
    assert.ok(read.ok);
    const reread=await read.json();
    assert.equal(reread.results[1].rows[0].cursor,1);
    assert.equal(reread.results[2].rows[0].count,1);
    const resume=await request([context,query("select jardim.life_ingest_batch($1,1,$2::jsonb,true) as checkpoint",[fingerprint,sample])]);
    assert.ok(resume.ok);
    const resumed=(await resume.json()).results[1].rows[0].checkpoint;
    assert.equal(resumed.cursor,2); assert.equal(resumed.duplicates,1); assert.equal(resumed.complete,true);
    console.log("PASS: separate committed transactions, remote reread, checkpoint resume and deduplication");
  } finally {
    const read=await request([context,query("select cursor::int as cursor from jardim.life_ingest_sources where fingerprint=$1",[fingerprint])]);
    assert.ok(read.ok);
    const cursor=(await read.json()).results[1].rows[0]?.cursor;
    if (cursor!==undefined) {
      const cleanup=await request([context,query("select jardim.life_ingest_delete($1,$2::bigint) as removed",[fingerprint,String(cursor)])]);
      assert.ok(cleanup.ok);
      assert.equal((await cleanup.json()).results[1].rows[0].removed,true);
    }
    const cleaned=await request([context,query("select (select count(*)::int from jardim.life_ingest_sources) as sources,(select count(*)::int from jardim.life_geo_observations) as observations")]);
    assert.ok(cleaned.ok);
    assert.deepEqual((await cleaned.json()).results[1].rows[0],{sources:0,observations:0});
    console.log("PASS: controlled source deletion and cleanup");
  }
} catch {
  console.error("LIFE_INGEST_SMOKE failed at:",stage);
  process.exitCode=1;
}
