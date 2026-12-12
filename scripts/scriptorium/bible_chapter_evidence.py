"""Recover explicit chapter numbers using independent layout evidence."""
import re

def recover_chapters(page, body, matches, boundaries):
    """Require a unique bold chapter numeral and an aligned verse 1, 2 pair."""
    numbers = {}
    for run in page["runs"]:
        value = run["text"].strip()
        if (re.fullmatch(r"[1-9][0-9]{0,2}", value)
                and run["font"].startswith("TimesNewRomanPS")
                and run["flags"] & 16 and not run["superscript"]
                and run["size"] >= 12):
            number = int(value)
            numbers[number] = numbers.get(number, 0) + 1
    result = []
    occupied = {b["offset"] for b in boundaries}
    for number, count in numbers.items():
        if count != 1:
            continue
        hits = list(re.finditer(r"(?m)^[ \t]*(" + str(number) + r")[ \t]*(?=\n|[^\W\d_])", body))
        if len(hits) != 1:
            continue
        offset = len(body[:hits[0].start(1)].encode("utf-16-le")) // 2
        if offset in occupied:
            continue
        following = [m for m in matches if m["offset"] > offset][:2]
        if [m["number"] for m in following] != [1, 2]:
            continue
        if any(m.get("part") for m in following):
            continue
        if following[0]["offset"] - offset > 200:
            continue
        if any(offset < b["offset"] <= following[1]["offset"] for b in boundaries):
            continue
        if any(m["offset"] == offset for m in matches):
            continue
        result.append(dict(kind="chapter", number=number, offset=offset,
                           chapter_anchor=True, layout_recovered=True))
    return result
