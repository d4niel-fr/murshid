import Foundation

/// One person's turn on a slide.
public struct Line: Equatable {
    public let who: String
    public let text: String
    /// Something to do or wait for, written in brackets at the start. Shown but never listened for.
    public let note: String
    /// The words as written, for showing on screen.
    public let shown: [String]
    /// How many matched words have gone by at the end of each shown word.
    public let progress: [Int]

    public init(who: String, text: String) {
        self.who = who
        let bracket = text.hasPrefix("(") ? text.firstIndex(of: ")") : nil
        note = bracket.map { String(text[text.index(after: text.startIndex)..<$0]) } ?? ""
        let said = bracket.map { text[text.index(after: $0)...].trimmingCharacters(in: .whitespaces) } ?? text
        self.text = said
        shown = said.split(whereSeparator: { $0.isWhitespace }).map(String.init)
        var marks: [Int] = []
        var prefix = ""
        for word in shown {
            prefix += " " + word
            marks.append(normalise(prefix).count)
        }
        progress = marks
    }

    public var length: Int { progress.last ?? 0 }
}

public struct Slide: Equatable {
    public let lines: [Line]
    /// Its number in the presentation, when the script leaves some slides out.
    public var number: Int?
    public init(lines: [Line]) { self.lines = lines }
    public var text: String { lines.map(\.text).joined(separator: " ") }

    /// Reads speaker notes such as "Daniel: Hello. Vardhan: Hi." into turns.
    public init(notes: String) {
        let flat = notes.components(separatedBy: .newlines).joined(separator: " ")
            .replacingOccurrences(of: "\u{0B}", with: " ")
        let label = try! NSRegularExpression(pattern: "(?:^|\\s)([A-Z][A-Za-z]{1,19}):\\s+")
        let whole = NSRange(flat.startIndex..., in: flat)
        let found = label.matches(in: flat, range: whole)
        var lines: [Line] = []
        func add(_ who: String, _ from: Int, _ to: Int) {
            guard let r = Range(NSRange(location: from, length: max(0, to - from)), in: flat) else { return }
            let text = flat[r].trimmingCharacters(in: .whitespacesAndNewlines)
            if !text.isEmpty { lines.append(Line(who: who, text: text)) }
        }
        add("", 0, found.first?.range.location ?? whole.length)
        for (i, m) in found.enumerated() {
            let who = Range(m.range(at: 1), in: flat).map { String(flat[$0]).capitalized } ?? ""
            add(who, m.range.location + m.range.length, i + 1 < found.count ? found[i + 1].range.location : whole.length)
        }
        self.lines = lines
    }
}

/// Reads a text script: "# 1" starts a slide, "NAME: words" is a turn.
public func readScript(_ text: String) -> [Slide] {
    var blocks: [[String]] = [], numbers: [Int?] = []
    for line in text.components(separatedBy: .newlines) {
        if line.hasPrefix("#") {
            blocks.append([])
            numbers.append(Int(line.dropFirst().trimmingCharacters(in: .whitespaces)))
        } else if !blocks.isEmpty { blocks[blocks.count - 1].append(line) }
    }
    return zip(blocks, numbers).map { block, number in
        var slide = Slide(notes: block.joined(separator: "\n"))
        slide.number = number
        return slide
    }
}

/// "timer: ALEX" above the first slide means Alex isn't there, so a timer runs in place of each of Alex's lines.
public func timedSpeakers(_ text: String) -> Set<String> {
    for line in text.components(separatedBy: .newlines) {
        if line.hasPrefix("#") { return [] }
        let parts = line.split(separator: ":", maxSplits: 1).map { $0.trimmingCharacters(in: .whitespaces) }
        if parts.count == 2, parts[0].lowercased() == "timer" {
            return Set(parts[1].split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces).capitalized })
        }
    }
    return []
}

/// How long an average speaker takes to say something out loud, about 150 words a minute,
/// counting the pauses at commas and full stops.
public func readingTime(_ text: String) -> Double {
    let words = text.split(whereSeparator: { $0.isWhitespace }).map(String.init)
    var seconds = 0.0
    for (i, word) in words.enumerated() {
        let beats = syllables(word)
        if beats > 0 { seconds += Double(beats) * 0.225 + 0.05 }
        guard let mark = word.last(where: { !"\"'\u{201D}\u{2019})".contains($0) }) else { continue }
        if ".!?\u{2026}".contains(mark) {
            seconds += i == words.count - 1 ? 0.35 : 0.6
        } else if ",;:".contains(mark) {
            seconds += 0.3
        }
    }
    return seconds
}

private let speller: NumberFormatter = {
    let speller = NumberFormatter()
    speller.numberStyle = .spellOut
    speller.locale = Locale(identifier: "en_US")
    return speller
}()

func syllables(_ word: String) -> Int {
    let plain = String(word.filter { $0.isLetter || $0.isNumber })
    guard !plain.isEmpty else { return 0 }
    if let number = Int(plain) {
        let spelled = speller.string(from: NSNumber(value: number)) ?? plain
        return max(1, spelled.split(whereSeparator: { !$0.isLetter }).reduce(0) { $0 + syllables(String($1)) })
    }
    // Initials such as CV are read letter by letter.
    if plain.count > 1, plain.count <= 4, plain == plain.uppercased() { return plain.reduce(0) { $0 + ($1 == "W" ? 3 : 1) } }
    let letters = Array(plain.lowercased())
    var count = 0, wasVowel = false
    for letter in letters {
        let vowel = "aeiouy".contains(letter)
        if vowel, !wasVowel { count += 1 }
        wasVowel = vowel
    }
    let end = String(letters.suffix(3))
    if count > 1, end.hasSuffix("e"), !end.hasSuffix("le") { count -= 1 }
    if count > 1, end.hasSuffix("ed"), end != "ted", end != "ded" { count -= 1 }
    return max(1, count)
}

/// The part before (-1) or after (1) the one being read. It goes on to the next slide when this one runs out.
public func neighbour(_ by: Int, in slides: [Slide], slide: Int, spoken: Int) -> (slide: Int, line: Int)? {
    guard slides.indices.contains(slide) else { return nil }
    let lines = slides[slide].lines
    var end = 0
    let now = lines.firstIndex { end += $0.length; return end > spoken } ?? max(0, lines.count - 1)
    if lines.indices.contains(now + by) { return (slide, now + by) }
    guard slides.indices.contains(slide + by) else { return nil }
    return (slide + by, by > 0 ? 0 : max(0, slides[slide + by].lines.count - 1))
}
