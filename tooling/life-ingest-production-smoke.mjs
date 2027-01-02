import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
const origin="https://jardim.migos.club";
const endpoint=origin+"/v2/life/ingest";
const key=createHash("sha256").update("ci-geo-"+randomUUID()).digest("hex");
let stage="authentication",cookie="";
const headers=()=>({Origin:origin,Cookie:cookie,"Content-Type":"application/json"});
async function request(method,params="",body) {
  const response=await fetch(endpoint+params,{method,headers:headers(),redirect:"manual",signal:AbortSignal.timeout(30000),...(body?{body:JSON.stringify(body)}:{})});
  assert.ok(response.ok);
  return response.json();
}
try {
  assert.ok(process.env.JARDIM_PASSWORD);
  const login=await fetch(origin+"/auth/login",{method:"POST",headers:{Origin:origin},body:new URLSearchParams({password:process.env.JARDIM_PASSWORD}),redirect:"manual",signal:AbortSignal.timeout(30000)});
  assert.equal(login.status,303);
  cookie=login.headers.getSetCookie().map(v=>v.split(";")[0]).join("; ");
  assert.ok(cookie);
  stage="production API initial checkpoint";
  const params="?fingerprint="+key;
  const empty=await request("GET",params);
  assert.equal(empty.sources.length,0);
  // Synthetic coordinates and unique timestamp; no personal history or raw data in logs.
  const point={kind:"point",provenance:"observed",lat:0,lon:0,at:new Date().toISOString()};
  const first={fingerprint:key,start:0,items:[point],complete:false};
  try {
    const accepted=await request("POST","",first);
    assert.equal(accepted.cursor,1);
    const remote=await request("GET",params);
    assert.equal(remote.sources[0].cursor,1);
    assert.equal(remote.records.length,1);
    assert.deepEqual(remote.records[0].payload,point);
    stage="production API replay and resume";
    assert.deepEqual(await request("POST","",first),accepted);
    const complete=await request("POST","",{fingerprint:key,start:1,items:[point],complete:true});
    assert.equal(complete.cursor,2);
    assert.equal(complete.duplicates,1);
    const final=await request("GET",params);
    assert.equal(final.records.length,1);
    assert.equal(final.sources[0].complete,true);
    console.log("PASS: authenticated production API committed, reread, replayed and resumed the remote source");
  } finally {
    stage="production API cleanup";
    const current=await request("GET",params);
    if (current.sources[0]) {
      assert.equal((await request("DELETE",params+"&cursor="+current.sources[0].cursor)).removed,true);
    }
    const cleaned=await request("GET",params);
    assert.equal(cleaned.sources.length,0); assert.equal(cleaned.records.length,0);
    console.log("PASS: synthetic source and unshared geographic records removed");
  }
} catch {
  console.error("LIFE_INGEST_PRODUCTION_SMOKE failed at:",stage);
  process.exitCode=1;
} finally {
  if(cookie) await fetch(origin+"/auth/logout",{method:"POST",headers:headers(),signal:AbortSignal.timeout(15000)}).catch(()=>undefined);
}
