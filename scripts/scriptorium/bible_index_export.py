"""Validate candidate index records before any database write."""
def validate_export(refs, pages):
    units = {p["id"]: len(p["body"].encode("utf-16-le")) // 2 for p in pages}
    seen = set()
    output = []
    for ref in refs:
        if ref["status"] != "candidate":
            continue
        key = (ref["book"], ref["chapter"], ref["verse"], ref["part"])
        if key in seen:
            raise ValueError("Duplicate canonical reference")
        if not ref["spans"] or ref["chapter"] < 1 or ref["verse"] < 1:
            raise ValueError("Invalid canonical reference")
        for span in ref["spans"]:
            length = units.get(span["unit_id"], -1)
            if not 0 <= span["start_offset"] < span["end_offset"] <= length:
                raise ValueError("Invalid source span")
        seen.add(key)
        output.append(ref)
    return output
