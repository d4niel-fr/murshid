import Foundation
import CueCore

struct ScriptError: Error {
    let message: String
}

/// Finds the pitch script and turns it into hints for the recognizers.
enum ScriptLoader {
    /// The script to use at launch: the file chosen last time, else the app bundle's
    /// Resources/script.json, else the copy compiled into the app (EmbeddedScript.swift).
    static func loadAtLaunch() -> (script: PitchScript, name: String) {
        if let path = Settings.scriptPath, let script = try? load(path: path) {
            return (script, URL(fileURLWithPath: path).lastPathComponent)
        }
        if let url = Bundle.main.url(forResource: "script", withExtension: "json"),
           let data = try? Data(contentsOf: url),
           let script = try? decodeChecked(data) {
            return (script, "built-in script")
        }
        if let script = try? decodeChecked(Data(embeddedScriptJSON.utf8)) {
            return (script, "built-in script")
        }
        return (placeholder, "no script")
    }

    static func builtIn() -> PitchScript {
        if let url = Bundle.main.url(forResource: "script", withExtension: "json"),
           let data = try? Data(contentsOf: url),
           let script = try? decodeChecked(data) {
            return script
        }
        return (try? decodeChecked(Data(embeddedScriptJSON.utf8))) ?? placeholder
    }

    static func load(path: String) throws -> PitchScript {
        let data = try Data(contentsOf: URL(fileURLWithPath: path))
        return try decodeChecked(data)
    }

    static func decodeChecked(_ data: Data) throws -> PitchScript {
        let script = try PitchScript.decode(data)
        guard !script.slides.isEmpty else { throw ScriptError(message: "The script has no slides.") }
        return script
    }

    /// One empty slide, used only if even the built-in script cannot be read.
    static var placeholder: PitchScript {
        let json = #"{"title":"No script","speakers":[],"slides":[{"n":1,"id":"none","headline":"No script loaded","lines":[],"advance_cue":null}]}"#
        // This literal is known to decode; the force try can only fail if the model changes.
        return try! PitchScript.decode(Data(json.utf8))
    }

    static func describe(_ error: Error) -> String {
        if let scriptError = error as? ScriptError { return scriptError.message }
        if let decoding = error as? DecodingError {
            switch decoding {
            case .keyNotFound(let key, let context):
                return "Missing \"\(key.stringValue)\" at \(path(context.codingPath))."
            case .typeMismatch(_, let context), .valueNotFound(_, let context):
                return "Wrong or empty value at \(path(context.codingPath)). \(context.debugDescription)"
            case .dataCorrupted(let context):
                return "The file is not valid JSON. \(context.debugDescription)"
            @unknown default:
                return error.localizedDescription
            }
        }
        return error.localizedDescription
    }

    private static func path(_ keys: [CodingKey]) -> String {
        if keys.isEmpty { return "the top level" }
        return keys.map { key -> String in
            if let index = key.intValue { return "[\(index)]" }
            return "." + key.stringValue
        }.joined()
    }

    /// Phrases that help Apple's recognizer: speaker names, every advance cue, and capitalised
    /// words that are not at the start of a sentence (names like Murshid, Teams, Arabic, CV).
    static func contextualStrings(for script: PitchScript) -> [String] {
        var out: [String] = []
        var seen = Set<String>()
        func add(_ phrase: String) {
            let trimmed = phrase.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty, seen.insert(trimmed.lowercased()).inserted else { return }
            out.append(trimmed)
        }
        for speaker in script.speakers { add(speaker) }
        for slide in script.slides {
            if let cue = slide.advance_cue { add(cue) }
        }
        for slide in script.slides {
            for line in slide.lines {
                for sentence in line.text.components(separatedBy: CharacterSet(charactersIn: ".!?")) {
                    let tokens = sentence.split(whereSeparator: { ch in
                        !ch.isLetter && ch != "'" && ch != "\u{2019}"
                    }).map(String.init)
                    for token in tokens.dropFirst() {
                        guard token.count >= 2, token.first?.isUppercase == true else { continue }
                        if token.hasPrefix("I'") || token.hasPrefix("I\u{2019}") { continue }
                        add(token)
                    }
                }
            }
        }
        return Array(out.prefix(100))
    }

    /// A short prompt for OpenAI transcription: names and unusual words, so they are spelled right.
    static func transcriptionPrompt(for script: PitchScript) -> String {
        let names = contextualStrings(for: script).filter { !$0.contains(" ") }
        let list = names.prefix(40).joined(separator: ", ")
        return "A two-person startup pitch called \(script.title). Words used: \(list)."
    }
}
