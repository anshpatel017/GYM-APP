#!/usr/bin/env python3
"""Extract the translated exercise catalogs (es/it/zh) from the Flutter source.

Reads ../GymMane/lib/l10n/catalog_<lang>.dart (kExerciseName<Lang> : id->name and
kExerciseSteps<Lang> : id->[steps]) and writes src/catalog/data/catalogI18n.json
as { names: { es:{id:name}, it:{...}, zh:{...} }, steps: { es:{id:[...]}, ... } }.
Read-only on the Flutter source. Run from the gymmane-rn project root.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.normpath(os.path.join(ROOT, "..", "GymMane", "lib", "l10n"))
OUT = os.path.join(ROOT, "src", "catalog", "data", "catalogI18n.json")

LANGS = {"es": "Es", "it": "It", "zh": "Zh"}


class P:
    """A tiny recursive-descent parser for the Dart collection literals used here:
    maps { 'k': <v>, ... } and lists [ <v>, ... ] of single/double-quoted strings."""

    def __init__(self, s: str, i: int):
        self.s = s
        self.i = i

    def ws(self) -> None:
        while self.i < len(self.s) and self.s[self.i] in " \t\r\n,":
            self.i += 1

    def string(self) -> str:
        q = self.s[self.i]
        assert q in "'\"", f"expected quote at {self.i}: {self.s[self.i-10:self.i+10]!r}"
        self.i += 1
        out = []
        while True:
            c = self.s[self.i]
            if c == "\\":
                nxt = self.s[self.i + 1]
                out.append({"n": "\n", "t": "\t", "r": "\r"}.get(nxt, nxt))
                self.i += 2
            elif c == q:
                self.i += 1
                return "".join(out)
            else:
                out.append(c)
                self.i += 1

    def value(self):
        self.ws()
        c = self.s[self.i]
        if c in "'\"":
            return self.string()
        if c == "[":
            return self.list()
        if c == "{":
            return self.map()
        raise AssertionError(f"unexpected char {c!r} at {self.i}")

    def list(self) -> list:
        self.i += 1  # [
        out = []
        while True:
            self.ws()
            if self.s[self.i] == "]":
                self.i += 1
                return out
            out.append(self.value())

    def map(self) -> dict:
        self.i += 1  # {
        out = {}
        while True:
            self.ws()
            if self.s[self.i] == "}":
                self.i += 1
                return out
            key = self.string()
            self.ws()
            assert self.s[self.i] == ":", f"expected : at {self.i}"
            self.i += 1
            out[key] = self.value()


def parse_map(text: str, marker: str) -> dict:
    at = text.index(marker)
    brace = text.index("{", at)
    return P(text, brace).map()


def main() -> None:
    names: dict = {}
    steps: dict = {}
    for code, suffix in LANGS.items():
        text = open(os.path.join(SRC, f"catalog_{code}.dart"), encoding="utf-8").read()
        names[code] = parse_map(text, f"kExerciseName{suffix}")
        steps[code] = parse_map(text, f"kExerciseSteps{suffix}")
        print(f"  {code}: {len(names[code])} names, {len(steps[code])} step-sets")
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"names": names, "steps": steps}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {OUT}")


if __name__ == "__main__":
    main()
