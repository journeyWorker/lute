#!/usr/bin/env python3
"""Check that editors/nvim/queries/lute/*.scm mirrors every quest/on/objective/entry
pattern in tree-sitter-lute/queries/*.scm."""

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
FILES = ("highlights", "folds", "tags")
NODES = ("quest", "on", "objective", "entry")


def covers(text: str, node: str) -> bool:
    head = re.compile(rf"\({node}\b")
    return any(
        head.search(line) and not line.lstrip().startswith(";")
        for line in text.splitlines()
    )


def main() -> int:
    failures: list[str] = []
    for name in FILES:
        canon = (ROOT / "tree-sitter-lute" / "queries" / f"{name}.scm").read_text(encoding="utf-8")
        mirror = (ROOT / "editors" / "nvim" / "queries" / "lute" / f"{name}.scm").read_text(encoding="utf-8")
        for node in NODES:
            if covers(canon, node) and not covers(mirror, node):
                failures.append(f"{name}.scm: canonical covers ({node} but nvim mirror does not")
    if failures:
        for msg in failures:
            print(msg, file=sys.stderr)
        return 1
    print("nvim query mirror matches canonical queries.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
