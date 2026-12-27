import XCTest
@testable import CueCore

final class TrackerTests: XCTestCase {
    let script = readScript("""
    # 1
    SAM: Hello, I'm Sam, and I bake bread in Grade eleven.
    ALEX: I'm Alex. Every loaf you'll see is real.
    # 2
    ALEX: On Monday we sold seven loaves before lunch.
    # 3
    SAM: Then the oven broke, and four customers went home hungry.
    # 4
    ALEX: So we fixed it.
    # 5
    SAM: A new oven costs a hundred and fifty dirhams, which is less than we expected to pay.
    # 6
    ALEX: Next year we want to open a second shop near the school. Thank you.
    """)

    struct Seeded: RandomNumberGenerator {
        var state: UInt64
        mutating func next() -> UInt64 {
            state = state &* 6364136223846793005 &+ 1442695040888963407
            return state ^ (state >> 29)
        }
    }

    /// Feeds words one at a time, the way live partial results arrive.
    func run(_ words: [(slide: Int, word: String)]) -> (tracker: Tracker, early: Int) {
        var tracker = Tracker(slides: script.map(\.text)), heard: [String] = [], early = 0
        for item in words {
            heard.append(item.word)
            switch tracker.hear(heard.suffix(14).joined(separator: " ")) {
            case .stay: break
            case .soon(let n), .now(let n):
                if n > item.slide + 1 { early += 1 }
                tracker.show(n)
            }
        }
        return (tracker, early)
    }

    var clean: [(slide: Int, word: String)] {
        script.enumerated().flatMap { i, s in s.text.split(separator: " ").map { (i, String($0)) } }
    }

    func testReadsSpeakersAndSlides() {
        XCTAssertEqual(script.count, 6)
        XCTAssertEqual(script[0].lines.map(\.who), ["Sam", "Alex"])
        XCTAssertEqual(script[1].lines[0].text, "On Monday we sold seven loaves before lunch.")
    }

    func testNotesOnOneLineSplitIntoTurns() {
        let slide = Slide(notes: "Daniel: Hi, I'm here. Vardhan: Me too.")
        XCTAssertEqual(slide.lines.map(\.who), ["Daniel", "Vardhan"])
        XCTAssertEqual(slide.lines.map(\.text), ["Hi, I'm here.", "Me too."])
    }

    func testNumbersMatchHoweverTheyAreWritten() {
        XCTAssertEqual(normalise("a hundred and fifty dirhams"), ["a", "150", "dirhams"])
        XCTAssertEqual(normalise("150 dirhams"), ["150", "dirhams"])
        XCTAssertEqual(normalise("Grade twenty one"), normalise("Grade 21"))
    }

    func testCleanReadReachesTheEnd() {
        let result = run(clean)
        XCTAssertEqual(result.tracker.slide, 5)
        XCTAssertEqual(result.early, 0)
    }

    func testStaysUntilTheLineIsDone() {
        var tracker = Tracker(slides: script.map(\.text))
        tracker.jump(to: 1)
        XCTAssertEqual(tracker.hear("On Monday we sold"), .stay)
        XCTAssertEqual(tracker.spokenInSlide, 4)
        XCTAssertEqual(tracker.hear("On Monday we sold seven loaves before lunch"), .now(2))
    }

    func testOneVoiceMissingStillFinishes() {
        for keep in ["Sam", "Alex"] {
            let words = script.enumerated().flatMap { i, s in
                s.lines.filter { $0.who == keep }.flatMap { $0.shown.map { (i, $0) } }
            }
            let result = run(words)
            XCTAssertGreaterThanOrEqual(result.tracker.slide, 4, "only \(keep) heard")
            XCTAssertEqual(result.early, 0)
        }
    }

    func testChatDoesNotMoveSlides() {
        let chat = "hey can you hear me yeah wait let me share my screen okay is it showing now cool should we start then"
        XCTAssertEqual(run(chat.split(separator: " ").map { (0, String($0)) }).tracker.slide, 0)
    }

    func testMisheardAndMissingWords() {
        let noise = ["um", "like", "basically", "right", "okay", "yeah"]
        var finished = 0
        for seed in 1...40 {
            var random = Seeded(state: UInt64(seed) &* 7919)
            var words: [(slide: Int, word: String)] = []
            for item in clean {
                let x = Double.random(in: 0..<1, using: &random)
                if x < 0.1 { continue }
                words.append(x < 0.2 ? (item.slide, noise.randomElement(using: &random)!) : item)
            }
            let result = run(words)
            XCTAssertEqual(result.early, 0)
            if result.tracker.slide == 5 { finished += 1 }
        }
        XCTAssertGreaterThanOrEqual(finished, 38)
    }

    func testSkippingSlidesCatchesUp() {
        XCTAssertEqual(run(clean.filter { !(1...3).contains($0.slide) }).tracker.slide, 5)
    }

    func testMovingByHandPicksUpFromThere() {
        var tracker = Tracker(slides: script.map(\.text))
        tracker.jump(to: 3)
        XCTAssertEqual(tracker.hear("so we fixed it"), .now(4))
        tracker.jump(to: 1)
        XCTAssertEqual(tracker.slide, 1)
        XCTAssertEqual(tracker.spokenInSlide, 0)
    }

    func testTimerSpeakersAreReadFromTheTop() {
        XCTAssertEqual(timedSpeakers("timer: ALEX\n# 1\nSAM: Hi."), ["Alex"])
        XCTAssertEqual(timedSpeakers("# 1\nSAM: Hi.\ntimer: ALEX"), [])
    }

    func testReadingTimeIsAnAverageSpeakersPace() {
        let text = "Tuition, training, chess, homework from six teachers. The only person who sees all of it is the student, and nobody else knows how full the week really is until something comes in late."
        let words = Double(text.split(separator: " ").count)
        XCTAssertEqual(words / readingTime(text) * 60, 150, accuracy: 15)
        XCTAssertGreaterThan(readingTime("Stop. Look. Listen."), readingTime("Stop look listen"))
        XCTAssertEqual(syllables("37"), 4)
        XCTAssertEqual(syllables("CV"), 2)
    }

    func testOneLineAtATimeStaysOnTheLineAndFinishes() {
        var tracker = Tracker(slides: ["So we fixed it that night.", "Nobody goes home hungry this week."], alone: true)
        XCTAssertEqual(tracker.hear("nobody goes home hungry this week"), .stay)
        XCTAssertEqual(tracker.hear("nobody goes home hungry this week so we fixed it that night"), .now(1))
        tracker.jump(to: 1)
        XCTAssertEqual(tracker.hear("nobody goes home hungry this week so we fixed it that night"), .stay)
        tracker.ignore("nobody goes home hungry this week so we fixed it that night okay then")
        tracker.jump(to: 1)
        XCTAssertEqual(tracker.hear("nobody goes home hungry this week so we fixed it that night okay then nobody goes home hungry this week"), .now(2))
    }

    func testSlideNumbersAndNotes() {
        let read = readScript("# 9\nSAM: One.\n# 11\nALEX: (Press Send) Two words.")
        XCTAssertEqual(read.map(\.number), [9, 11])
        XCTAssertEqual(read[1].lines[0].note, "Press Send")
        XCTAssertEqual(read[1].lines[0].text, "Two words.")
        XCTAssertEqual(read[1].lines[0].length, 2)
    }

    /// The next and back buttons, as (slide, line) from 0.
    func testPartsGoOneByOneAndThenOnToTheNextSlide() {
        func go(_ by: Int, _ slide: Int, _ spoken: Int) -> [Int]? {
            neighbour(by, in: script, slide: slide, spoken: spoken).map { [$0.slide, $0.line] }
        }
        let first = script[0].lines[0].length
        XCTAssertEqual(go(1, 0, 0), [0, 1])
        XCTAssertEqual(go(1, 0, 3), [0, 1])
        XCTAssertEqual(go(1, 0, first), [1, 0])
        XCTAssertEqual(go(-1, 1, 0), [0, 1])
        XCTAssertEqual(go(-1, 0, first), [0, 0])
        XCTAssertNil(go(-1, 0, 0))
        XCTAssertNil(go(1, script.count - 1, 0))
    }

    func testVoiceCarriesOnAfterGoingToTheNextPart() {
        var tracker = Tracker(slides: script.map(\.text))
        tracker.jump(to: 0, word: script[0].lines[0].length)
        XCTAssertEqual(tracker.spokenInSlide, script[0].lines[0].length)
        XCTAssertEqual(tracker.hear("I'm Alex every loaf you'll see is real"), .now(1))
    }

    func testGoingBackIgnoresWhatWasSaidBefore() {
        var tracker = Tracker(slides: script.map(\.text))
        tracker.jump(to: 2)
        let old = "then the oven broke and four customers went home hungry"
        XCTAssertEqual(tracker.hear(old), .now(3))
        tracker.show(3)
        tracker.jump(to: 2)
        XCTAssertEqual(tracker.hear(old), .stay)
        XCTAssertEqual(tracker.spokenInSlide, 0)
        XCTAssertEqual(tracker.hear(old + " " + old), .now(3))
        tracker.jump(to: 2)
        XCTAssertEqual(tracker.hear("then the oven broke and four customers went home hungry"), .now(3))
    }
}
