"""Build atomic per-reference D1 batches, preserving verified references."""
def reference_batch(owner, edition, ref):
    key = [owner, edition, ref["book"], ref["chapter"], ref["verse"], ref["part"]]
    predicate = "owner_id=? AND edition_id=? AND book=? AND chapter=? AND verse=? AND part=?"
    lookup = "SELECT id FROM scriptorium_bible_references WHERE " + predicate + " AND status='candidate'"
    statements = [
        {"sql": "INSERT INTO scriptorium_bible_references(owner_id,edition_id,book,chapter,verse,part,status) VALUES(?,?,?,?,?,?,'candidate') ON CONFLICT(owner_id,edition_id,book,chapter,verse,part) DO UPDATE SET status='candidate' WHERE scriptorium_bible_references.status='ambiguous'", "params": key},
        {"sql": "DELETE FROM scriptorium_bible_spans WHERE owner_id=? AND reference_id IN (" + lookup + ")", "params": [owner, *key]},
    ]
    for sequence, span in enumerate(ref["spans"]):
        statements.append({
            "sql": "INSERT INTO scriptorium_bible_spans(owner_id,reference_id,unit_id,sequence,start_offset,end_offset) SELECT ?,r.id,u.id,?,?,? FROM scriptorium_bible_references r JOIN scriptorium_units u ON u.owner_id=r.owner_id AND u.edition_id=r.edition_id WHERE r.id IN (" + lookup + ") AND u.id=?",
            "params": [owner, sequence, span["start_offset"], span["end_offset"], *key, span["unit_id"]],
        })
    return statements
