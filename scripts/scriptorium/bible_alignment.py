"""Align ordered typography evidence to existing text markers.

Only uniquely determined complete alignments are accepted.
"""
def align(evidence, candidates):
    source = [c for c in candidates if c["kind"] == "verse"]
    def key(item):
        return item["number"], item.get("part", "")
    def scan(reverse=False):
        indices = range(len(source)-1, -1, -1) if reverse else range(len(source))
        targets = list(reversed(evidence)) if reverse else evidence
        iterator = iter(indices)
        matches = []
        for target in targets:
            for index in iterator:
                if key(source[index]) == key(target):
                    matches.append(index)
                    break
            else:
                return None
        return list(reversed(matches)) if reverse else matches
    first, last = scan(), scan(True)
    if first is None or last is None:
        return [], len(evidence)
    result = []
    for target, left, right in zip(evidence, first, last):
        if left == right:
            result.append({**target, "offset": source[left]["offset"]})
    return result, len(evidence) - len(result)
