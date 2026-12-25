import Foundation

public enum TranscriptHeuristics {
    /// True when a recognizer's new word list looks like a fresh start rather than a revision of
    /// the previous list. Some macOS versions start the transcription over after a pause inside
    /// the same recognition task; treat that like a session restart (carry the unconsumed words
    /// over, see `CueMatcher.unconsumedWords`). A normal revision ("a hundred and fifty" to
    /// "150") keeps the same first words and loses only a few words.
    public static func looksLikeRestart(previous: [String], current: [String]) -> Bool {
        guard previous.count >= 4, current.count + 2 < previous.count else { return false }
        var shared = 0
        while shared < current.count && shared < previous.count && previous[shared] == current[shared] {
            shared += 1
        }
        // Different first word: a fresh start. Same first word or two: only if most words went.
        return shared == 0 || (shared < 3 && current.count * 2 < previous.count)
    }
}
