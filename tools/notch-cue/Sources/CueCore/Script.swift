import Foundation

/// One person's turn on a slide.
public struct Line: Equatable {
    public let who: String
    public let text: String
    /// The words as written, for showing on screen.
    public let shown: [String]
    /// How many matched words have gone by at the end of each shown word.
    public let progress: [Int]

    public init(who: String, text: String) {
        self.who = who
        self.text = text
        shown = text.split(whereSeparator: { $0.isWhitespace }).map(String.init)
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
    var blocks: [[String]] = []
    for line in text.components(separatedBy: .newlines) {
        if line.hasPrefix("#") { blocks.append([]) } else if !blocks.isEmpty { blocks[blocks.count - 1].append(line) }
    }
    return blocks.map { Slide(notes: $0.joined(separator: "\n")) }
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
