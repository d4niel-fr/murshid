import XCTest
@testable import CueCore

final class CueMatcherTests: XCTestCase {
    /// A trimmed 3-slide script in the same shape as script.json.
    static let json = #"""
    {
      "title": "Test pitch",
      "speakers": ["Daniel", "Vardan"],
      "slides": [
        {"n": 1, "id": "one", "kind": "cover", "headline": "One",
         "lines": [
           {"who": "Daniel", "text": "Hi, I'm Daniel."},
           {"who": "Vardan", "text": "We built Murshid, a manager for a student's week. Everything you see is demo data, but the app is real and it's live."}
         ],
         "advance_cue": "real and it's live"},
        {"n": 2, "id": "two", "headline": "Two",
         "lines": [{"who": "Daniel", "text": "Schools plan every minute of the school day. Then at three o'clock, the student is on their own."}],
         "advance_cue": "is on their own"},
        {"n": 3, "id": "three", "headline": "Three",
         "lines": [{"who": "Vardan", "text": "Thank you."}],
         "advance_cue": null}
      ]
    }
    """#

    static let base = Date(timeIntervalSinceReferenceDate: 1_000)

    func makeScript(_ text: String = CueMatcherTests.json) throws -> PitchScript {
        try PitchScript.decode(Data(text.utf8))
    }

    struct Fired: Equatable {
        let wordIndex: Int
        let to: Int
        let reason: CueMatcher.Reason?
    }

    /// Feeds `words` one at a time (one partial result per word, 0.4 s apart) and records every
    /// advance with the index of the word that caused it.
    func feed(_ matcher: inout CueMatcher, _ words: [String], prefix: [String] = [],
              start: Date = CueMatcherTests.base) -> (fired: [Fired], session: [String]) {
        var session = prefix
        var fired: [Fired] = []
        for (k, w) in words.enumerated() {
            session.append(w)
            let now = start.addingTimeInterval(Double(k) * 0.4)
            if case .advance(let to) = matcher.update(sessionWords: session, now: now) {
                fired.append(Fired(wordIndex: k, to: to, reason: matcher.lastReason))
            }
        }
        return (fired, session)
    }

    // (a) The whole slide spoken word by word moves exactly once, inside the closing cue.
    func testFullSlideAdvancesOnceAtTheEnd() throws {
        let script = try makeScript()
        let words = script.slides[0].allWords
        var m = CueMatcher(script: script)
        let result = feed(&m, words)
        XCTAssertEqual(result.fired.count, 1)
        let cueStart = words.count - script.slides[0].cueWords.count
        XCTAssertGreaterThanOrEqual(result.fired.first?.wordIndex ?? -1, cueStart)
        XCTAssertEqual(result.fired.first?.to, 1)
        XCTAssertEqual(result.fired.first?.reason, CueMatcher.Reason.cue)
        XCTAssertEqual(m.slideIndex, 1)
    }

    // (b) Cue words said early in the slide (before minimumProgress) do not move it.
    func testEarlyCueWordsDoNotAdvance() throws {
        let script = try makeScript(#"""
        {"title": "T", "speakers": ["A"], "slides": [
          {"n": 1, "id": "a", "headline": "A", "lines": [{"who": "A", "text": "Real and it's live, that is what we promise. Murshid plans the week around real life and re-plans it whenever something changes for the student. Today the app is real and it's live."}], "advance_cue": "real and it's live"},
          {"n": 2, "id": "b", "headline": "B", "lines": [{"who": "A", "text": "Thank you."}], "advance_cue": null}
        ]}
        """#)
        let words = script.slides[0].allWords

        var early = CueMatcher(script: script)
        XCTAssertEqual(feed(&early, Array(words.dropLast(4))).fired, [], "the early cue words must not fire")

        var m = CueMatcher(script: script)
        let result = feed(&m, words)
        XCTAssertEqual(result.fired.count, 1)
        XCTAssertGreaterThanOrEqual(result.fired.first?.wordIndex ?? -1, words.count - 4)
    }

    // (c) One dropped or misspelled cue word still moves the slide.
    func testDroppedOrMisspelledCueWordStillAdvances() throws {
        let script = try makeScript()
        let body = Array(script.slides[0].allWords.dropLast(4))   // everything before "real and its live"

        var dropped = CueMatcher(script: script)
        let r1 = feed(&dropped, body + ["real", "its", "live"])
        XCTAssertEqual(r1.fired.map(\.to), [1])
        XCTAssertEqual(r1.fired.first?.reason, CueMatcher.Reason.cue)

        var misspelled = CueMatcher(script: script)
        let r2 = feed(&misspelled, body + ["real", "and", "itz", "lyve"])
        XCTAssertEqual(r2.fired.map(\.to), [1])
        XCTAssertEqual(r2.fired.first?.reason, CueMatcher.Reason.cue)
    }

    // (d) The cooldown stops one burst of words from moving two slides at once.
    func testCooldownStopsDoubleSkip() throws {
        let script = try makeScript()
        let burst = script.slides[0].allWords + script.slides[1].allWords
        var m = CueMatcher(script: script)
        let t = CueMatcherTests.base
        XCTAssertEqual(m.update(sessionWords: burst, now: t), .advance(to: 1))
        XCTAssertEqual(m.update(sessionWords: burst, now: t.addingTimeInterval(0.5)), CueMatcher.Event.none)
        XCTAssertEqual(m.slideIndex, 1)
        // Once the cooldown is over, slide 2's cue (really heard in the burst) counts.
        XCTAssertEqual(m.update(sessionWords: burst, now: t.addingTimeInterval(1.3)), .advance(to: 2))
    }

    // (e) newSession() resets the offset into the word list.
    func testNewSessionResetsOffset() throws {
        let script = try makeScript()
        let slide2 = script.slides[1].allWords
        let later = CueMatcherTests.base.addingTimeInterval(50)

        var withReset = CueMatcher(script: script)
        _ = feed(&withReset, script.slides[0].allWords)
        XCTAssertEqual(withReset.slideIndex, 1)
        withReset.newSession()
        XCTAssertEqual(withReset.update(sessionWords: slide2, now: later), .advance(to: 2))

        var withoutReset = CueMatcher(script: script)
        _ = feed(&withoutReset, script.slides[0].allWords)
        XCTAssertEqual(withoutReset.update(sessionWords: slide2, now: later), CueMatcher.Event.none,
                       "the old offset hides the new session's words")
    }

    // (e2) A session restart in the middle of a slide keeps the slide's words via unconsumedWords.
    func testRestartMidSlideCarriesWordsOver() throws {
        let script = try makeScript()
        let slide2 = script.slides[1].allWords
        var m = CueMatcher(script: script)
        let first = feed(&m, script.slides[0].allWords + Array(slide2.prefix(10)))
        XCTAssertEqual(m.slideIndex, 1)
        let carry = m.unconsumedWords(of: first.session)
        m.newSession()
        let second = feed(&m, Array(slide2.dropFirst(10)), prefix: carry,
                          start: CueMatcherTests.base.addingTimeInterval(60))
        XCTAssertEqual(second.fired.map(\.to), [2])
    }

    // (f) The last slide never moves on.
    func testLastSlideNeverAdvances() throws {
        let script = try makeScript()
        var m = CueMatcher(script: script)
        m.jump(to: 2, sessionWordCount: 0, now: CueMatcherTests.base)
        let words = script.slides[0].allWords + script.slides[1].allWords
            + Normalizer.words("thank you real and it's live is on their own")
        XCTAssertEqual(m.update(sessionWords: words, now: CueMatcherTests.base.addingTimeInterval(10)), CueMatcher.Event.none)
        XCTAssertEqual(m.slideIndex, 2)
        // Jumping past the end stays on the last slide.
        m.jump(to: 99, sessionWordCount: words.count, now: CueMatcherTests.base)
        XCTAssertEqual(m.slideIndex, 2)
    }

    // (g) Normalizer: case, straight and curly apostrophes, punctuation, hyphens, digits.
    func testNormalizer() {
        XCTAssertEqual(Normalizer.words("It's 3 o\u{2019}clock, isn't it? Re-plans: CV!"),
                       ["its", "3", "oclock", "isnt", "it", "re", "plans", "cv"])
        XCTAssertEqual(Normalizer.words("  Hello,\nWORLD...  "), ["hello", "world"])
        XCTAssertEqual(Normalizer.words(""), [])
        XCTAssertEqual(Normalizer.words("!!! ---"), [])
    }

    // Closing-words fallback: two cue words lost, most of the last 8 words heard.
    func testClosingWordsFallback() throws {
        let script = try makeScript()
        let body = Array(script.slides[0].allWords.dropLast(4))
        var m = CueMatcher(script: script)
        let words = body + ["and", "its"] + Array(script.slides[1].allWords.prefix(3))
        let r = feed(&m, words)
        XCTAssertEqual(r.fired, [Fired(wordIndex: body.count + 3, to: 1, reason: .closingWords)])
    }

    // Next slide's opening: this slide's whole ending lost, the next slide's first words heard.
    func testNextOpeningRecovery() throws {
        let script = try makeScript()
        let s1 = script.slides[0].allWords
        let s2 = script.slides[1].allWords
        var m = CueMatcher(script: script)
        let words = Array(s1.dropLast(8)) + Array(repeating: "um", count: 8) + s2
        let r = feed(&m, words)
        XCTAssertEqual(r.fired.map(\.to), [1, 2])
        XCTAssertEqual(r.fired.first?.reason, CueMatcher.Reason.nextOpening)
        XCTAssertEqual(r.fired.last?.reason, CueMatcher.Reason.cue)
    }

    // Catch-up: this slide's ending and the next slide's opening lost, the next slide's cue heard.
    func testCatchUpMovesTwoSlides() throws {
        let script = try makeScript()
        let s1 = script.slides[0].allWords
        let s2 = script.slides[1].allWords
        var m = CueMatcher(script: script)
        let words = Array(s1.dropLast(8)) + Array(repeating: "um", count: 8)
            + Array(repeating: "uh", count: 8) + Array(s2.dropFirst(8))
        let r = feed(&m, words)
        XCTAssertEqual(r.fired.count, 1)
        XCTAssertEqual(r.fired.first?.to, 2)
        XCTAssertEqual(r.fired.first?.reason, CueMatcher.Reason.catchUp)
    }

    func testManualJumpResetsWindow() throws {
        let script = try makeScript()
        var m = CueMatcher(script: script)
        let heard = Normalizer.words("hello everyone")
        m.jump(to: 1, sessionWordCount: heard.count, now: CueMatcherTests.base)
        XCTAssertEqual(m.lastReason, CueMatcher.Reason.manual)
        let r = feed(&m, script.slides[1].allWords, prefix: heard,
                     start: CueMatcherTests.base.addingTimeInterval(5))
        XCTAssertEqual(r.fired.map(\.to), [2])
    }

    func testRecognizerStartingOverIsDetected() {
        let before = Normalizer.words("a footballer has a manager who sorts out the schedule")
        XCTAssertTrue(TranscriptHeuristics.looksLikeRestart(previous: before, current: ["students", "dont"]))
        XCTAssertFalse(TranscriptHeuristics.looksLikeRestart(previous: before, current: before + ["students"]))
        let price = Normalizer.words("schools pay a hundred and fifty dirhams per student")
        XCTAssertFalse(TranscriptHeuristics.looksLikeRestart(previous: price, current: Normalizer.words("schools pay 150 dirhams per student")),
                       "a revision that keeps the first words is not a restart")
        XCTAssertFalse(TranscriptHeuristics.looksLikeRestart(previous: ["hi"], current: []))
    }

    func testFuzzyWordMatching() {
        XCTAssertTrue(CueMatcher.similar("check", "checkin"))
        XCTAssertTrue(CueMatcher.similar("ticket", "tixket"))
        XCTAssertFalse(CueMatcher.similar("is", "iz"), "short words must match exactly")
        XCTAssertFalse(CueMatcher.similar("real", "wheel"))
        XCTAssertEqual(CueMatcher.editDistance("kitten", "sitting"), 3)
        XCTAssertEqual(CueMatcher.inOrderMatches(cue: ["real", "and", "its", "live"],
                                                 in: ["the", "app", "is", "real", "its", "live"]), 3)
    }

    /// The real pitch script (tools/murshid-cue/script.json), read clean word by word:
    /// one advance per slide change, each one inside its own slide's closing cue.
    func testRealScriptCleanRead() throws {
        let url = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent()   // CueCoreTests
            .deletingLastPathComponent()   // Tests
            .deletingLastPathComponent()   // murshid-cue
            .appendingPathComponent("script.json")
        guard let data = try? Data(contentsOf: url) else {
            throw XCTSkip("script.json not found at \(url.path)")
        }
        let script = try PitchScript.decode(data)
        XCTAssertGreaterThan(script.slides.count, 10)

        var stream: [String] = []
        var cueRanges: [ClosedRange<Int>] = []
        for slide in script.slides {
            stream += slide.allWords
            cueRanges.append((stream.count - max(slide.cueWords.count, 1))...(stream.count - 1))
        }
        var m = CueMatcher(script: script)
        let r = feed(&m, stream)
        XCTAssertEqual(r.fired.count, script.slides.count - 1)
        for f in r.fired {
            XCTAssertEqual(f.reason, CueMatcher.Reason.cue)
            XCTAssertTrue(cueRanges[f.to - 1].contains(f.wordIndex),
                          "slide \(f.to) fired at word \(f.wordIndex), cue is \(cueRanges[f.to - 1])")
        }
        XCTAssertEqual(m.slideIndex, script.slides.count - 1)
    }
}
