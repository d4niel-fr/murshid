#!/usr/bin/env python3
"""Python mirror of CueCore's CueMatcher, plus a simulation of a live pitch.

Run from tools/murshid-cue:
    python3 Support/matcher_sim.py [path/to/script.json] [--runs N] [--seed S] [--check]

--check exits with status 1 if a clean read misses or mistimes any cue, or if any run fires early.

`CueMatcher` below follows Sources/CueCore/CueMatcher.swift step for step. Keep the two in step:
if you change one, change the other and run this file again.

`OriginalCueMatcher` is the first version of the Swift matcher, kept only for comparison.

What is simulated:
  * both speakers read every slide in order, word by word (one partial result per word),
  * the app restarts the recognition session about every 120 words and carries over the words
    the matcher still needs (as the app does),
  * a noisy run that drops 5% of words and misspells another 5%,
  * the same runs with about 8 words delivered at a time (like the OpenAI engine's chunks),
  * an extra noisy run that also inserts 3% filler words nobody said ("and", "the", "um"...).
For every slide it records where the advance fired relative to the slide's closing cue:
  early  = fired before the first cue word was spoken
  missed = the slide's own words never fired it (a catch-up on the next cue may still fix it)
  late   = fired more than 4 words after the slide's last word (plus the chunk size in chunk mode)
"""
import json
import math
import random
import re
import sys
from functools import lru_cache
from pathlib import Path


# ----------------------------------------------------------------------------- Normalizer
def normalize(text):
    """Same as Normalizer.words in Script.swift: lowercase, drop apostrophes, split on anything
    that is not a letter or digit."""
    t = text.lower().replace("'", "").replace("\u2019", "")
    return re.findall(r"[^\W_]+", t)


# ----------------------------------------------------------------------------- shared helpers
def edit_distance(a, b):
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        prev, d[0] = d[0], i
        for j in range(1, len(b) + 1):
            tmp = d[j]
            d[j] = min(d[j] + 1, d[j - 1] + 1, prev + (0 if a[i - 1] == b[j - 1] else 1))
            prev = tmp
    return d[len(b)]


@lru_cache(maxsize=None)
def similar(a, b):
    if a == b:
        return True
    shorter = min(len(a), len(b))
    if shorter >= 4 and (a.startswith(b) or b.startswith(a)):
        return True
    if shorter >= 4 and edit_distance(a, b) <= 1:
        return True
    return False


@lru_cache(maxsize=200000)
def lcs_prefix_counts(phrase, words):
    """row[j] = how many phrase words appear in order (fuzzy) within words[:j].
    Both arguments are tuples (cached because the simulation rescans the same spans)."""
    prev = [0] * (len(words) + 1)
    for c in phrase:
        row = [0] * (len(words) + 1)
        for j, w in enumerate(words):
            row[j + 1] = prev[j] + 1 if similar(c, w) else max(prev[j + 1], row[j])
        prev = row
    return tuple(prev)


class Slide:
    def __init__(self, raw):
        self.n = raw["n"]
        self.cue_words = tuple(normalize(raw.get("advance_cue") or ""))
        self.all_words = tuple(normalize(" ".join(l["text"] for l in raw["lines"])))


# ----------------------------------------------------------------------------- tuned matcher
class CueMatcher:
    """Mirror of CueMatcher.swift (the version shipped)."""

    closing_word_count = 8
    closing_delay_words = 2
    opening_word_count = 8

    def __init__(self, slides):
        self.slides = slides
        self.slide_index = 0
        self.consumed = 0
        self.last_advance = -math.inf
        self.minimum_progress = 0.35
        self.cooldown = 1.2
        self.catch_up_progress = 0.8
        self.last_reason = None

    def new_session(self):
        self.consumed = 0

    def unconsumed_words(self, session_words, limit=80):
        start = min(self.consumed, len(session_words))
        rest = session_words[start:]
        return rest[-limit:] if len(rest) > limit else rest

    def jump(self, index, session_word_count, now):
        self.slide_index = max(0, min(index, len(self.slides) - 1))
        self.consumed = session_word_count
        self.last_advance = now
        self.last_reason = "manual"

    def needed_words(self, i):
        return int(len(self.slides[i].all_words) * self.minimum_progress)

    def update(self, session_words, now):
        if self.consumed > len(session_words):
            self.consumed = len(session_words)   # recognizer shortened its guess
        last = len(self.slides) - 1
        if self.slide_index >= last:
            return None
        if now - self.last_advance < self.cooldown:
            return None
        i = self.slide_index
        slide = self.slides[i]
        if not slide.cue_words:
            return None                          # no cue: this slide is moved by hand
        window = tuple(session_words[self.consumed:])
        steps, end, reason = 1, None, None
        # 1 and 2: this slide's cue, or its closing words.
        found = self.slide_end(i, window, self.needed_words(i))
        if found is not None:
            end, reason = found
        # 3. Late recovery: this slide's ending was missed, but the next slide's opening words are
        #    heard after most of this slide. Move one slide, a few seconds late.
        if end is None:
            opening = self.slides[i + 1].all_words[:self.opening_word_count]
            if len(opening) >= 6:
                min_end = int(len(slide.all_words) * self.catch_up_progress) + self.required_matches(len(opening))
                e = self.completion_end(opening, window, min_end)
                if e is not None:
                    # The next slide's words started about len(opening) words before e: keep them
                    # in the window so they count toward the next slide's progress.
                    end, reason = max(0, e - len(opening)), "next_opening"
        # 4. Catch-up: this slide's ending and the next slide's opening were both missed, but the
        #    next slide's ending is heard. Move two slides.
        if end is None and i + 1 < last and self.slides[i + 1].cue_words:
            min_end = int(len(slide.all_words) * self.catch_up_progress) + self.needed_words(i + 1)
            found = self.slide_end(i + 1, window, min_end)
            if found is not None:
                end, reason, steps = found[0], "catch_up", 2
        if end is None:
            return None
        self.slide_index += steps
        self.consumed += end
        self.last_advance = now
        self.last_reason = reason
        return self.slide_index

    def slide_end(self, i, window, min_end):
        """Where slide i's ending is heard in window: (end index, exclusive; reason) or None."""
        slide = self.slides[i]
        # 1. The cue: its words heard in order (one may be missing), finished by the newest word.
        end = self.completion_end(slide.cue_words, window, min_end)
        if end is not None:
            return end, "cue"
        # 2. Fallback when the cue itself was misheard: most of the slide's closing words, and a
        #    couple more words heard after them (so a clean cue always wins and fires first).
        closing = slide.all_words[-self.closing_word_count:]
        if len(closing) >= 6:
            e = self.completion_end(closing, window, min_end)
            if e is not None and len(window) >= e + self.closing_delay_words:
                return e, "closing_words"
        return None

    @staticmethod
    def required_matches(count):
        if count >= 6:
            return count - 2
        if count >= 4:
            return count - 1
        return count

    @classmethod
    def completion_end(cls, phrase, window, min_end):
        """Earliest end index (exclusive) into window where the newest word completes the phrase
        inside a short span ending there. None if that never happens at or after min_end."""
        if not phrase:
            return None
        required = cls.required_matches(len(phrase))
        span = max(12, len(phrase) * 2)
        first = max(min_end, required, 1)
        for e in range(first, len(window) + 1):
            s = max(0, e - span)
            row = lcs_prefix_counts(phrase, window[s:e])
            if row[e - s] >= required and row[e - s - 1] < required:
                return e
        return None


# ----------------------------------------------------------------------------- original matcher
class OriginalCueMatcher:
    """The first Swift version, before tuning. Only used for comparison."""

    def __init__(self, slides):
        self.slides = slides
        self.slide_index = 0
        self.consumed = 0
        self.last_advance = -math.inf
        self.minimum_progress = 0.35
        self.cooldown = 1.2

    def new_session(self):
        self.consumed = 0

    def unconsumed_words(self, session_words, limit=80):
        return []  # the original design had no carry-over between sessions

    def update(self, session_words, now):
        if self.consumed > len(session_words):
            self.consumed = 0
        if self.slide_index >= len(self.slides) - 1:
            return None
        if now - self.last_advance < self.cooldown:
            return None
        window = tuple(session_words[self.consumed:])
        slide = self.slides[self.slide_index]
        cue = slide.cue_words
        if not cue:
            return None
        need = int(len(slide.all_words) * self.minimum_progress)
        if len(window) < max(len(cue), need):
            return None
        tail = window[-max(12, len(cue) * 3):]
        required = len(cue) - 1 if len(cue) >= 4 else len(cue)
        if lcs_prefix_counts(cue, tail)[len(tail)] < required:
            return None
        self.slide_index += 1
        self.consumed = len(session_words)
        self.last_advance = now
        return self.slide_index


# ----------------------------------------------------------------------------- simulation
LETTERS = "abcdefghijklmnopqrstuvwxyz"


def misspell(word, rng):
    pos = rng.randrange(len(word))
    choices = [c for c in LETTERS if c != word[pos]]
    return word[:pos] + rng.choice(choices) + word[pos + 1:]


def build_stream(slides):
    """Global word stream with, for each slide, (first index, cue start index, last index)."""
    stream, bounds = [], []
    for s in slides:
        start = len(stream)
        stream.extend(s.all_words)
        end = len(stream) - 1
        cue_start = end - len(s.cue_words) + 1 if s.cue_words else None
        bounds.append((start, cue_start, end))
    return stream, bounds


FILLERS = ("and", "the", "so", "um", "a", "it")


def simulate(matcher_cls, slides, rng=None, drop=0.0, typo=0.0, extra=0.0, chunk=1, restart_every=120,
             words_per_second=2.5):
    """One pitch. Times are seconds of speech (2.5 words a second)."""
    stream, bounds = build_stream(slides)
    m = matcher_cls(slides)
    carry, session = [], []
    next_restart = restart_every
    fired = {}      # slide index left -> (stream index of the newest word spoken, reason or "skipped")
    reasons = {}
    pending = []    # recognised words not yet delivered (chunk mode)
    for idx, word in enumerate(stream):
        t = idx / words_per_second
        heard = word
        if rng is not None:
            r = rng.random()
            if r < drop:
                heard = None
            elif r < drop + typo:
                heard = misspell(word, rng)
        if heard is not None:
            pending.append(heard)
        if rng is not None and extra and rng.random() < extra:
            pending.append(rng.choice(FILLERS))   # a word nobody said
        deliver = len(pending) >= chunk or idx == len(stream) - 1
        if deliver and pending:
            session.extend(pending)
            pending = []
            before = m.slide_index
            result = m.update(carry + session, now=t)
            if result is not None:
                reason = getattr(m, "last_reason", None) or "cue"
                for k in range(before, result - 1):
                    fired[k] = (idx, "skipped")   # passed over by a catch-up
                fired[result - 1] = (idx, reason)  # the slide whose words were heard
                reasons[reason] = reasons.get(reason, 0) + 1
            if len(session) >= next_restart:
                carry = m.unconsumed_words(carry + session)
                m.new_session()
                session = []
                next_restart = restart_every if rng is None else rng.randint(restart_every - 20, restart_every + 20)
    out = {"advances": 0, "early": [], "missed": [], "late": [], "catch_up": [], "final": m.slide_index,
           "reasons": reasons, "recovered_late": []}
    events = set()
    for k in range(len(slides) - 1):
        start, cue_start, end = bounds[k]
        if k not in fired:
            out["missed"].append(slides[k].n)
            continue
        at, kind = fired[k]
        events.add(at)
        if kind == "skipped":
            out["missed"].append(slides[k].n)
            out["catch_up"].append(slides[k].n)
            continue
        if kind == "next_opening":
            # own ending missed; moved a few words into the next slide
            out["missed"].append(slides[k].n)
            out["recovered_late"].append(slides[k].n)
            if at < cue_start:
                out["early"].append(slides[k].n)
            continue
        if at < cue_start:
            out["early"].append(slides[k].n)
        elif at > end + 4 + (chunk - 1):
            out["late"].append(slides[k].n)
    out["advances"] = len(events)
    return out


def describe(r):
    return (f"advances={r['advances']} reached slide {r['final'] + 1} "
            f"early={r['early']} missed={r['missed']} late={r['late']}")


def main():
    args = sys.argv[1:]
    path = None
    runs, seed = 500, 7
    check = False
    failures = []
    i = 0
    while i < len(args):
        if args[i] == "--check":
            check = True; i += 1
        elif args[i] == "--runs":
            runs = int(args[i + 1]); i += 2
        elif args[i] == "--seed":
            seed = int(args[i + 1]); i += 2
        else:
            path = args[i]; i += 1
    if path is None:
        path = Path(__file__).resolve().parent.parent / "script.json"
    raw = json.loads(Path(path).read_text())
    slides = [Slide(s) for s in raw["slides"]]
    expected = len(slides) - 1
    print(f"script: {path}  slides: {len(slides)}  advances expected per run: {expected}")

    for name, cls in (("original", OriginalCueMatcher), ("tuned (shipped)", CueMatcher)):
        print(f"\n== {name} matcher ==")
        clean = simulate(cls, slides)
        clean8 = simulate(cls, slides, chunk=8)
        print("clean, word by word, restart every 120 words: " + describe(clean))
        print("clean, 8-word chunks:                         " + describe(clean8))
        if cls is CueMatcher:
            for label, r in (("clean", clean), ("clean chunks", clean8)):
                if r["early"] or r["missed"] or r["late"] or r["advances"] != expected:
                    failures.append(f"{label}: {describe(r)}")
        for label, chunk, extra in (("noisy, word by word ", 1, 0.0), ("noisy, 8-word chunks", 8, 0.0),
                                    ("noisy + 3% extra words, word by word", 1, 0.03)):
            rng = random.Random(seed)
            tot = {"early": 0, "missed": 0, "late": 0, "catch_up": 0, "opening": 0, "stuck": 0, "perfect": 0}
            reasons = {}
            missed_by_slide = {}
            for _ in range(runs):
                r = simulate(cls, slides, rng=rng, drop=0.05, typo=0.05, extra=extra, chunk=chunk)
                tot["early"] += len(r["early"])
                tot["missed"] += len(r["missed"])
                tot["late"] += len(r["late"])
                tot["catch_up"] += len(r["catch_up"])
                tot["opening"] += len(r["recovered_late"])
                for key, v in r["reasons"].items():
                    reasons[key] = reasons.get(key, 0) + v
                if r["final"] < expected:
                    tot["stuck"] += 1
                if not r["early"] and not r["missed"] and not r["late"] and r["final"] == expected:
                    tot["perfect"] += 1
                for n in r["missed"]:
                    missed_by_slide[n] = missed_by_slide.get(n, 0) + 1
            print(f"{label} ({runs} runs, 5% dropped + 5% misspelled, {runs * expected} cues): "
                  f"early={tot['early']} missed={tot['missed']} (moved a few words late on the next "
                  f"slide's opening {tot['opening']}, moved two at once by catch-up {tot['catch_up']}) "
                  f"late={tot['late']} | runs that never reached the last slide={tot['stuck']} "
                  f"| runs with every slide on cue={tot['perfect']}")
            if cls is CueMatcher:
                print("     advances by rule: " + ", ".join(f"{k}={v}" for k, v in sorted(reasons.items())))
                if tot["early"]:
                    failures.append(f"{label.strip()}: {tot['early']} early advances")
            if missed_by_slide:
                worst = sorted(missed_by_slide.items(), key=lambda kv: -kv[1])[:6]
                print("     most missed slides (slide: times): " + ", ".join(f"{n}: {c}" for n, c in worst))

    if check:
        if failures:
            print("\nCHECK FAILED:\n  " + "\n  ".join(failures))
            sys.exit(1)
        print("\nCHECK PASSED: clean runs hit every cue, no early advances in any run.")


if __name__ == "__main__":
    main()
