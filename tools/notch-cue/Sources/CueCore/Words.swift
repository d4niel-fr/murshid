import Foundation

private let ones: [String: Int] = Dictionary(uniqueKeysWithValues:
    "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen"
        .split(separator: " ").enumerated().map { (String($1), $0) })
private let tens: [String: Int] = Dictionary(uniqueKeysWithValues:
    "twenty thirty forty fifty sixty seventy eighty ninety"
        .split(separator: " ").enumerated().map { (String($1), ($0 + 2) * 10) })

/// Lowercases, drops punctuation and turns spelled-out numbers into digits,
/// so "Grade eleven" in speech matches "Grade 11" in the script.
public func normalise(_ text: String) -> [String] {
    let cleaned = text.lowercased()
        .replacingOccurrences(of: "'", with: "")
        .replacingOccurrences(of: "\u{2019}", with: "")
        .replacingOccurrences(of: ",", with: "")
    let raw = cleaned.components(separatedBy: CharacterSet.alphanumerics.inverted).filter { !$0.isEmpty }
    var out: [String] = []
    var number: Int?
    func flush() { if let n = number { out.append(String(n)); number = nil } }
    for (i, word) in raw.enumerated() {
        if let one = ones[word] {
            if let n = number, (n >= 20 && n % 10 == 0 && one > 0 && one < 10) || (n > 0 && n % 100 == 0) {
                number = n + one
            } else {
                flush()
                number = one
            }
        } else if let ten = tens[word] {
            if let n = number, n > 0, n % 100 == 0 {
                number = n + ten
            } else {
                flush()
                number = ten
            }
        } else if word == "hundred" {
            let n = number ?? 1
            number = n < 10 ? n * 100 : n
        } else if word == "and", let n = number, n >= 100, n % 100 == 0, i + 1 < raw.count,
                  ones[raw[i + 1]] != nil || tens[raw[i + 1]] != nil {
            continue
        } else {
            flush()
            out.append(word)
        }
    }
    flush()
    return out
}

func editDistance(_ a: [Character], _ b: [Character]) -> Int {
    var previous = Array(0...b.count)
    for (i, x) in a.enumerated() {
        var row = [i + 1]
        for (j, y) in b.enumerated() {
            row.append(min(previous[j + 1] + 1, row[j] + 1, previous[j] + (x == y ? 0 : 1)))
        }
        previous = row
    }
    return previous[b.count]
}

/// True when two words are the same, or close enough for a misheard word.
func alike(_ a: String, _ b: String) -> Bool {
    if a == b { return true }
    let x = Array(a), y = Array(b)
    let longest = max(x.count, y.count)
    guard min(x.count, y.count) >= 4 else { return false }
    return editDistance(x, y) <= (longest <= 5 ? 1 : longest <= 8 ? 2 : 3)
}
