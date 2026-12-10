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
    return count
