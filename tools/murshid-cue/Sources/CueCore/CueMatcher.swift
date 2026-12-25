import Foundation

/// Follows the speakers through the script and says when to move to the next slide.
///
/// Feed it the words of the current transcription session (the whole session each time: Apple's
/// recognizer rewrites partial results, so the latest full list is the truth). When the current
/// slide's closing words are heard, `update` returns `.advance` and the matcher moves on.
///
/// Rules, checked in this order on every update (all positions are counted from where the current
/// slide started, and nothing fires before `minimumProgress` of the slide's words were heard):
/// 1. Cue: the slide's `advance_cue` words heard in order inside a short span, one word may be
///    missing (for cues of 4+ words), and the newest word is the one that completes it.
/// 2. Closing words: if the cue itself was misheard, most of the slide's last 8 words
///    (all but 2) heard in order, plus 2 more words after them, so a clean cue always fires first.
/// 3. Next opening: if this slide's ending was missed, the next slide's first 8 words (all but 2)
///    heard after most of this slide. Moves one slide, a few seconds late.
/// 4. Catch-up: this slide's ending and the next slide's opening were both missed, but the next
///    slide's ending (rule 1 or 2) is heard. Returns `.advance(to:)` two slides on.
/// A slide whose `advance_cue` is nil never moves by itself (move it by hand), and neither does
/// the last slide. `Support/matcher_sim.py` mirrors this file; keep the two in step.
public struct CueMatcher {
    public enum Event: Equatable { case none, advance(to: Int) }

    /// Which rule moved the slide most recently (shown in the panel while rehearsing).
    public enum Reason: String, Equatable {
        case cue
        case closingWords = "closing words"
        case nextOpening = "next slide's opening"
        case catchUp = "catch-up"
        case manual
    }

    public let script: PitchScript
    public private(set) var slideIndex: Int = 0
    public private(set) var lastReason: Reason?
    /// Index in the session's word list where the current slide started being spoken.
    private var consumed = 0
    private var lastAdvance: Date = .distantPast

    /// Fraction of a slide's words that must be heard before its cue counts. Stops a cue firing
    /// when its words happen to appear early in the same slide.
    public var minimumProgress: Double = 0.35
    /// Ignore cues for this long after a move, so one phrase can't skip two slides.
    public var cooldown: TimeInterval = 1.2
    /// Rules 3 and 4 only look past this fraction of the current slide's words.
    public var catchUpProgress: Double = 0.8

    static let closingWordCount = 8
    static let closingDelayWords = 2
    static let openingWordCount = 8

    public init(script: PitchScript) { self.script = script }

    public var currentSlide: PitchScript.Slide { script.slides[slideIndex] }

    /// Call when a new transcription session starts (its word list restarts at zero).
    public mutating func newSession() { consumed = 0 }

    /// The words of `sessionWords` heard since the current slide started (the newest `limit`).
    /// When a recognition session restarts mid-slide, call this on the old list, then
    /// `newSession()`, then pass these words in front of every word list of the new session, so
    /// the slide's progress and a cue split across the restart are not lost.
    public func unconsumedWords(of sessionWords: [String], limit: Int = 80) -> [String] {
        let start = min(consumed, sessionWords.count)
        return Array(sessionWords[start...].suffix(limit))
    }

    /// Jump to a slide by hand (arrow buttons, reset). Words already heard are not reused.
    public mutating func jump(to index: Int, sessionWordCount: Int, now: Date = Date()) {
        slideIndex = max(0, min(index, script.slides.count - 1))
        consumed = max(0, sessionWordCount)
        lastAdvance = now
        lastReason = .manual
    }

    public mutating func update(sessionWords: [String], now: Date = Date()) -> Event {
        if consumed > sessionWords.count { consumed = sessionWords.count }  // recognizer shortened its guess
        let last = script.slides.count - 1
        guard slideIndex < last else { return .none }
        guard now.timeIntervalSince(lastAdvance) >= cooldown else { return .none }
        let i = slideIndex
        let slide = script.slides[i]
        guard !slide.cueWords.isEmpty else { return .none }   // no cue: this slide is moved by hand
        let window = Array(sessionWords[consumed...])
        let slideWordCount = slide.allWords.count

        var steps = 1
        // Rules 1 and 2: this slide's cue, or its closing words.
        var found = slideEnd(i, in: window, minEnd: neededWords(i))

        // Rule 3: the next slide's opening words, heard after most of this slide.
        if found == nil {
            let opening = Array(script.slides[i + 1].allWords.prefix(Self.openingWordCount))
            if opening.count >= 6 {
                let minEnd = Self.fraction(slideWordCount, catchUpProgress) + Self.requiredMatches(opening.count)
                if let e = Self.completionEnd(of: opening, in: window, minEnd: minEnd) {
                    // The next slide started about opening.count words before e: keep those words
                    // in the window so they count toward the next slide's progress.
                    found = (max(0, e - opening.count), .nextOpening)
                }
            }
        }

        // Rule 4: catch-up on the next slide's ending.
        if found == nil, i + 1 < last, !script.slides[i + 1].cueWords.isEmpty {
            let minEnd = Self.fraction(slideWordCount, catchUpProgress) + neededWords(i + 1)
            if let hit = slideEnd(i + 1, in: window, minEnd: minEnd) {
                found = (hit.end, .catchUp)
                steps = 2
            }
        }

        guard let hit = found else { return .none }
        slideIndex += steps
        consumed += hit.end
        lastAdvance = now
        lastReason = hit.reason
        return .advance(to: slideIndex)
    }

    // MARK: - Rules

    func neededWords(_ index: Int) -> Int {
        Self.fraction(script.slides[index].allWords.count, minimumProgress)
    }

    /// Where slide `index`'s ending is heard in `window`: the end position (exclusive) and the rule.
    func slideEnd(_ index: Int, in window: [String], minEnd: Int) -> (end: Int, reason: Reason)? {
        let slide = script.slides[index]
        // Rule 1: the cue.
        if let e = Self.completionEnd(of: slide.cueWords, in: window, minEnd: minEnd) {
            return (e, .cue)
        }
        // Rule 2: the closing words, plus a couple more words after them.
        let closing = Array(slide.allWords.suffix(Self.closingWordCount))
        if closing.count >= 6,
           let e = Self.completionEnd(of: closing, in: window, minEnd: minEnd),
           window.count >= e + Self.closingDelayWords {
            return (e, .closingWords)
        }
        return nil
    }

    static func fraction(_ count: Int, _ share: Double) -> Int {
        Int((Double(count) * share).rounded(.down))
    }

    /// How many words of a phrase must be heard: all of a short one, all but one of 4 or 5 words,
    /// all but two of 6 or more.
    static func requiredMatches(_ count: Int) -> Int {
        if count >= 6 { return count - 2 }
        if count >= 4 { return count - 1 }
        return count
    }

    /// Earliest end position (exclusive) in `window`, at or after `minEnd`, where the newest word
    /// completes `phrase` inside a short span that ends there. nil if that never happens.
    static func completionEnd(of phrase: [String], in window: [String], minEnd: Int) -> Int? {
        guard !phrase.isEmpty else { return nil }
        let required = requiredMatches(phrase.count)
        let span = max(12, phrase.count * 2)
        let first = max(minEnd, required, 1)
        guard window.count >= first else { return nil }
        for e in first...window.count {
            let s = max(0, e - span)
            let row = prefixMatchCounts(cue: phrase, in: Array(window[s..<e]))
            if row[e - s] >= required && row[e - s - 1] < required { return e }
        }
        return nil
    }

    // MARK: - Fuzzy in-order matching

    /// How many cue words appear in order within `words`, allowing near-miss spellings.
    static func inOrderMatches(cue: [String], in words: [String]) -> Int {
        prefixMatchCounts(cue: cue, in: words)[words.count]
    }

    /// `row[j]` = how many cue words appear in order within `words[0..<j]` (fuzzy longest common
    /// subsequence: tolerant of a dropped or extra word).
    static func prefixMatchCounts(cue: [String], in words: [String]) -> [Int] {
        var prev = Array(repeating: 0, count: words.count + 1)
        for c in cue {
            var row = Array(repeating: 0, count: words.count + 1)
            for (j, w) in words.enumerated() {
                row[j + 1] = similar(c, w) ? prev[j] + 1 : max(prev[j + 1], row[j])
            }
            prev = row
        }
        return prev
    }

    static func similar(_ a: String, _ b: String) -> Bool {
        if a == b { return true }
        let shorter = min(a.count, b.count)
        if shorter >= 4 && (a.hasPrefix(b) || b.hasPrefix(a)) { return true }   // "check" / "checkin"
        if shorter >= 4 && editDistance(a, b) <= 1 { return true }            // "tixket"
        return false
    }

    static func editDistance(_ a: String, _ b: String) -> Int {
        let a = Array(a), b = Array(b)
        var d = Array(0...b.count)
        for i in 1...max(a.count, 1) where !a.isEmpty {
            var prev = d[0]; d[0] = i
            for j in stride(from: 1, through: b.count, by: 1) {
                let tmp = d[j]
                d[j] = min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] == b[j - 1] ? 0 : 1))
                prev = tmp
            }
        }
        return d[b.count]
    }
}
