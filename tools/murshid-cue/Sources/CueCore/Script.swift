import Foundation

/// The pitch script. Same JSON the deck, video and script document are generated from.
public struct PitchScript: Codable, Equatable {
    public struct Line: Codable, Equatable {
        public let who: String
        public let text: String
    }
    public struct Slide: Codable, Equatable {
        public let n: Int
        public let id: String
        public let headline: String
        public let lines: [Line]
        /// Last words of the slide. Hearing them moves to the next slide. nil on the last slide.
        public let advance_cue: String?

        public var cueWords: [String] { Normalizer.words(advance_cue ?? "") }
        public var allWords: [String] { Normalizer.words(lines.map(\.text).joined(separator: " ")) }
    }
    public let title: String
    public let speakers: [String]
    public let slides: [Slide]

    public static func decode(_ data: Data) throws -> PitchScript {
        try JSONDecoder().decode(PitchScript.self, from: data)
    }
}

public enum Normalizer {
    /// Lowercase, drop punctuation and apostrophes ("it's" -> "its"), split on anything else.
    public static func words(_ text: String) -> [String] {
        let lowered = text.lowercased().replacingOccurrences(of: "'", with: "").replacingOccurrences(of: "\u{2019}", with: "")
        var out: [String] = []
        var cur = ""
        for ch in lowered.unicodeScalars {
            if CharacterSet.alphanumerics.contains(ch) { cur.unicodeScalars.append(ch) }
            else if !cur.isEmpty { out.append(cur); cur = "" }
        }
        if !cur.isEmpty { out.append(cur) }
        return out
    }
}
