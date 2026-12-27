import Foundation

private let common: Set<String> = Set(
    "a an the and or of to in on it its is so that this for she her he we you i at by with as be they them if when but"
        .split(separator: " ").map(String.init))

/// Follows live speech through the script and says when to change slide.
public struct Tracker {
    public enum Cue: Equatable {
        case stay
        /// The last word or two haven't been heard yet. Move after a short pause.
        case soon(Int)
        /// The slide's words are finished. Move now.
        case now(Int)
    }

    private var script: [String] = []
    private var starts: [Int] = []
    private var ends: [Int] = []
    public private(set) var position = 0
    public private(set) var slide = 0
    /// Words in the newest transcript, and how many of them were said before the last move by hand.
    private var heard = 0
    private var skip = 0

    /// One line at a time: only the current line is listened for, and finishing the last one counts too.
    private let alone: Bool

    public init(slides: [String], alone: Bool = false) {
        self.alone = alone
        for text in slides {
            starts.append(script.count)
            script += normalise(text)
            ends.append(script.count)
        }
    }

    public var slideCount: Int { starts.count }

    /// Words of the current slide that have been said so far.
    public var spokenInSlide: Int {
        guard starts.indices.contains(slide) else { return 0 }
        return max(0, min(position, ends[slide]) - starts[slide])
    }

    /// Someone moved by hand, to a slide or to a word inside it. What was said before
    /// the move no longer counts, or going back would jump straight forward again.
    public mutating func jump(to index: Int, word: Int = 0) {
        guard !starts.isEmpty else { return }
        slide = max(0, min(index, starts.count - 1))
        position = min(ends[slide], starts[slide] + max(0, word))
        skip = heard
    }

    /// Something was said that isn't part of the script, so it never counts.
    public mutating func ignore(_ text: String) {
        heard = normalise(text).count
        skip = heard
    }

    /// The next transcript starts from nothing.
    public mutating func forget() {
        heard = 0
        skip = 0
    }

    /// Only the end of the line is missing, so a long silence means it was said but not heard.
    public var almost: Bool {
        guard ends.indices.contains(slide) else { return false }
        let size = ends[slide] - starts[slide], left = ends[slide] - position
        return left < size && left <= max(2, size / 5)
    }

    /// The slide on screen was moved forward by a cue.
    public mutating func show(_ index: Int) {
        guard starts.indices.contains(index) else { return }
        slide = index
        position = max(position, starts[index])
    }

    /// Feed the newest transcript, as often as it changes.
    public mutating func hear(_ text: String) -> Cue {
        let words = normalise(text)
        heard = words.count
        // A much shorter transcript is a new one, so none of it is old.
        skip = heard < skip - 3 ? 0 : min(skip, heard)
        let tail = Array(words.dropFirst(skip).suffix(10))
        if !tail.isEmpty, let end = match(tail, within: 45) ?? (alone ? nil : match(tail, within: script.count)) { position = max(position, end) }
        return cue()
    }

    /// Lines the last few heard words up with the script just ahead. The further ahead
    /// a match is, the more words it needs, so a chance word can't skip a slide.
    private func match(_ tail: [String], within reach: Int) -> Int? {
        guard ends.indices.contains(slide) else { return nil }
        let low = max(alone ? starts[slide] : 0, position - 4), high = min(alone ? ends[slide] : script.count, position + reach)
        guard low < high else { return nil }
        let window = Array(script[low..<high])
        var table = Array(repeating: Array(repeating: 0.0, count: window.count + 1), count: tail.count + 1)
        var best: (score: Double, end: Int)?
        // Finishing the slide in one go, or running on past it, takes more than a couple of chance words.
        let finish = ends[slide]
        for i in 1...tail.count {
            for j in 1...window.count {
                let gain = alike(tail[i - 1], window[j - 1]) ? (common.contains(window[j - 1]) ? 1.0 : 2.0) : -1.0
                table[i][j] = max(0, table[i - 1][j - 1] + gain, table[i - 1][j] - 0.7, table[i][j - 1] - 0.6)
                guard i >= tail.count - 1, gain > 0, table[i][j] > 0 else { continue }
                let end = low + j, ahead = end - position
                var needed = ahead <= 8 ? 3.0 : ahead <= 16 ? 5.0 : ahead <= 45 ? 8.0 : 11.0
                if position < finish {
                    if end > finish { needed = max(needed, 7) } else if end == finish, ahead > 2 { needed = max(needed, 5) }
                }
                let score = table[i][j] - 0.05 * Double(max(0, min(ahead, 60)))
                if table[i][j] >= needed, best == nil || score > best!.score { best = (score, end) }
            }
        }
        return best?.end
    }

    private func cue() -> Cue {
        guard slide < (alone ? ends.count : ends.count - 1) else { return .stay }
        var target = slide + 1
        while target + 1 < ends.count, position >= ends[target] { target += 1 }
        if position >= ends[slide] { return .now(target) }
        let size = ends[slide] - starts[slide]
        let slack = size >= 8 ? 2 : size >= 5 ? 1 : 0
        return position >= ends[slide] - slack && slack > 0 ? .soon(target) : .stay
    }
}
