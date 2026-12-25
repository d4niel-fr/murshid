import Foundation

/// Which speech-to-text engine listens.
enum EngineKind: String, CaseIterable {
    case apple
    case openai

    var title: String {
        switch self {
        case .apple: return "Apple on-device (no key)"
        case .openai: return "OpenAI (needs key)"
        }
    }

    var shortTitle: String {
        switch self {
        case .apple: return "Apple"
        case .openai: return "OpenAI"
        }
    }
}

/// Where "next slide" goes.
enum SendMode: String, CaseIterable {
    case frontmost
    case keynote
    case powerpoint

    var title: String {
        switch self {
        case .frontmost: return "Frontmost app (arrow key)"
        case .keynote: return "Keynote"
        case .powerpoint: return "PowerPoint"
        }
    }

    var shortTitle: String {
        switch self {
        case .frontmost: return "arrow key"
        case .keynote: return "Keynote"
        case .powerpoint: return "PowerPoint"
        }
    }
}

/// Choices kept in UserDefaults (domain com.murshid.cue when run from the app bundle).
enum Settings {
    private static var defaults: UserDefaults { UserDefaults.standard }

    static var engine: EngineKind {
        get { EngineKind(rawValue: defaults.string(forKey: "engine") ?? "") ?? .apple }
        set { defaults.set(newValue.rawValue, forKey: "engine") }
    }

    static var sendMode: SendMode {
        get { SendMode(rawValue: defaults.string(forKey: "sendMode") ?? "") ?? .frontmost }
        set { defaults.set(newValue.rawValue, forKey: "sendMode") }
    }

    static var autoAdvance: Bool {
        get { defaults.object(forKey: "autoAdvance") as? Bool ?? true }
        set { defaults.set(newValue, forKey: "autoAdvance") }
    }

    static var followKeys: Bool {
        get { defaults.object(forKey: "followKeys") as? Bool ?? true }
        set { defaults.set(newValue, forKey: "followKeys") }
    }

    static var showPanel: Bool {
        get { defaults.object(forKey: "showPanel") as? Bool ?? true }
        set { defaults.set(newValue, forKey: "showPanel") }
    }

    static var playSound: Bool {
        get { defaults.object(forKey: "playSound") as? Bool ?? false }
        set { defaults.set(newValue, forKey: "playSound") }
    }

    /// Script file chosen with "Load script JSON...". nil means the built-in script.
    static var scriptPath: String? {
        get {
            let path = defaults.string(forKey: "scriptPath") ?? ""
            return path.isEmpty ? nil : path
        }
        set {
            if let newValue, !newValue.isEmpty {
                defaults.set(newValue, forKey: "scriptPath")
            } else {
                defaults.removeObject(forKey: "scriptPath")
            }
        }
    }

    /// Speech locale for the Apple engine. Change with:
    /// `defaults write com.murshid.cue speechLocale en-GB`
    static var speechLocale: String {
        let value = defaults.string(forKey: "speechLocale") ?? ""
        return value.isEmpty ? "en-US" : value
    }

    /// The key typed into "Set OpenAI API key...". Never logged.
    static var storedOpenAIKey: String? {
        get {
            let key = defaults.string(forKey: "openAIKey") ?? ""
            return key.isEmpty ? nil : key
        }
        set {
            let key = (newValue ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            if key.isEmpty {
                defaults.removeObject(forKey: "openAIKey")
            } else {
                defaults.set(key, forKey: "openAIKey")
            }
        }
    }

    /// The stored key, else the OPENAI_API_KEY environment variable.
    static var openAIKey: String? {
        if let key = storedOpenAIKey { return key }
        let env = (ProcessInfo.processInfo.environment["OPENAI_API_KEY"] ?? "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return env.isEmpty ? nil : env
    }

    /// Change with: `defaults write com.murshid.cue openAIModel gpt-4o-transcribe`
    static var openAIModel: String {
        let value = defaults.string(forKey: "openAIModel") ?? ""
        return value.isEmpty ? "gpt-4o-mini-transcribe" : value
    }
}
