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


def recover(evidence, candidates):
    """Recover only pairs mandatory in every optimal ordered alignment."""
    source = [c for c in candidates if c["kind"] == "verse"]
    key = lambda item: (item["number"], item.get("part", ""))
    a, b = list(map(key, evidence)), list(map(key, source))
    # A letter glued to a number may be the first letter of the verse text.
    # Unsuffixed typography can disambiguate it, but only through mandatory alignment.
    def fused_match(i, j):
        return ("fused_chapter_candidate" in source[j] and a[i][0] == 1
                and (not a[i][1] or a[i][1] == b[j][1]))

    def compatible(i, j):
        return a[i] == b[j] or (a[i][0] == b[j][0] and not a[i][1]) or fused_match(i, j)
    n, m = len(a), len(b)
    forward = [[0]*(m+1) for _ in range(n+1)]
    backward = [[0]*(m+1) for _ in range(n+1)]
    for i in range(n):
        for j in range(m):
            forward[i+1][j+1] = max(forward[i][j+1], forward[i+1][j], forward[i][j]+int(compatible(i, j)))
    for i in range(n-1,-1,-1):
        for j in range(m-1,-1,-1):
            backward[i][j] = max(backward[i+1][j], backward[i][j+1], backward[i+1][j+1]+int(compatible(i, j)))
    optimum = forward[n][m]
    result = []
    for i in range(n):
        if any(forward[i][j]+backward[i+1][j]==optimum for j in range(m+1)):
            continue
        options = [j for j in range(m) if compatible(i, j) and forward[i][j]+1+backward[i+1][j+1]==optimum]
        if len(options)==1:
            j = options[0]
            marker = {**evidence[i], "offset": source[j]["offset"]}
            if fused_match(i, j):
                prefix = source[j]["fused_chapter_candidate"]
                marker.update(fused_chapter=prefix, source_offset=source[j]["offset"],
                              offset=source[j]["offset"] + len(str(prefix)))
            result.append(marker)
    return result, n-len(result)
