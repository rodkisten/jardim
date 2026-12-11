"""Persist candidate references using atomic D1 batches."""
import json
import os
import urllib.request
import urllib.error
from bible_index_sql import reference_batch

def persist(refs, owner, edition):
    account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
    url = f"https://api.cloudflare.com/client/v4/accounts/{account}/d1/database/83d55918-db72-4dd4-8f5d-08d15df2c009/query"
    headers = {"Authorization": "Bearer " + os.environ["CLOUDFLARE_API_TOKEN"], "Content-Type": "application/json"}
    refs = list(refs)
    if any(ref["status"] != "candidate" for ref in refs):
        raise ValueError("Only candidate references may be persisted")
    keys = {(r["book"], r["chapter"], r["verse"], r["part"]) for r in refs}
    if len(keys) != len(refs) or len({k[0] for k in keys}) != 73:
        raise ValueError("Refusing reconciliation of incomplete or duplicate index")
    count = 0
    for offset in range(0, len(refs), 10):
        group = refs[offset:offset + 10]
        statements = [statement for ref in group for statement in reference_batch(owner, edition, ref)]
        request = urllib.request.Request(url, data=json.dumps({'batch': [{'sql': s['sql'], 'params': [str(v) for v in s['params']]} for s in statements]}).encode(), headers=headers)
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                result = json.load(response)
        except urllib.error.HTTPError as error:
            raise RuntimeError(f'D1 HTTP {error.code} after {count} references: {error.read(4096).decode(errors="replace")}') from error
        if not result.get("success") or not all(item.get("success") for item in result.get("result", [])) or len(result.get("result", [])) != len(statements):
            raise RuntimeError(f"Index write failed after {count} references")
        count += len(group)
        if count % 100 == 0 or count == len(refs):
            print(json.dumps({'persisted_progress': count, 'total': len(refs)}), flush=True)
    # Reconcile only after every candidate batch has succeeded.
    def query(sql, params):
        request = urllib.request.Request(url, data=json.dumps({"sql": sql, "params": params}).encode(), headers=headers)
        with urllib.request.urlopen(request, timeout=60) as response:
            result = json.load(response)
        if not result.get("success") or not result["result"][0].get("success"):
            raise RuntimeError("Reconciliation query failed")
        return result["result"][0]
    stale = []
    cursor = 0
    while True:
        rows = query("SELECT id,book,chapter,verse,part FROM scriptorium_bible_references WHERE owner_id=? AND edition_id=? AND status='candidate' AND id>? ORDER BY id LIMIT 500", [owner, edition, str(cursor)])["results"]
        if not rows:
            break
        stale.extend(row["id"] for row in rows if (row["book"], row["chapter"], row["verse"], row["part"]) not in keys)
        cursor = rows[-1]["id"]
    for offset in range(0, len(stale), 80):
        ids = stale[offset:offset + 80]
        query("UPDATE scriptorium_bible_references SET status='ambiguous' WHERE owner_id=? AND edition_id=? AND status='candidate' AND id IN (" + ",".join("?" for _ in ids) + ")", [owner, edition, *map(str, ids)])
    print(json.dumps({"obsolete_candidates": len(stale)}), flush=True)
    return count
