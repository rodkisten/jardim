"""Persist candidate references using atomic D1 batches."""
import json
import os
import urllib.request
from bible_index_sql import reference_batch

def persist(refs, owner, edition):
    account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
    url = f"https://api.cloudflare.com/client/v4/accounts/{account}/d1/database/83d55918-db72-4dd4-8f5d-08d15df2c009/query"
    headers = {"Authorization": "Bearer " + os.environ["CLOUDFLARE_API_TOKEN"], "Content-Type": "application/json"}
    count = 0
    for ref in refs:
        if ref["status"] != "candidate":
            raise ValueError("Only candidate references may be persisted")
        statements = reference_batch(owner, edition, ref)
        request = urllib.request.Request(url, data=json.dumps(statements).encode(), headers=headers)
        with urllib.request.urlopen(request, timeout=60) as response:
            result = json.load(response)
        if not result.get("success") or not all(item.get("success") for item in result.get("result", [])) or len(result.get("result", [])) != len(statements):
            raise RuntimeError(f"Index write failed after {count} references")
        count += 1
    return count
