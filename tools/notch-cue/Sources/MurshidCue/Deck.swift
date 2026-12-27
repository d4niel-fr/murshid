import AppKit

/// Reads and moves the slides in Keynote or PowerPoint.
@MainActor
final class Deck {
    enum Kind { case keynote, powerpoint }
    struct App: Equatable {
        let kind: Kind
        let bundle: String
        let name: String
        let pid: pid_t
    }
    struct State: Equatable {
        var playing: Bool
        var slide: Int
        var count: Int
    }

    private(set) var app: App?
    private(set) var problem: String?
    private var compiled: [String: NSAppleScript] = [:]
    private var moving: Task<Void, Never>?

    /// Finds the open presentation, preferring one whose slideshow is playing.
    func state() -> State? {
        var best: (App, State)?
        for running in NSWorkspace.shared.runningApplications where running.activationPolicy == .regular {
            guard let id = running.bundleIdentifier else { continue }
            let kind: Kind
            if id.lowercased() == "com.microsoft.powerpoint" { kind = .powerpoint }
            else if id.lowercased().hasSuffix(".keynote") { kind = .keynote }
            else { continue }
            let candidate = App(kind: kind, bundle: id, name: running.localizedName ?? id, pid: running.processIdentifier)
            guard let state = read(candidate), state.count > 0 else { continue }
            if best == nil || (state.playing && !best!.1.playing) { best = (candidate, state) }
        }
        app = best?.0
        return best?.1
    }

    private func read(_ app: App) -> State? {
        let body: String
        switch app.kind {
        case .keynote:
            body = """
            if (count of documents) is 0 then return {0, 0, 0}
            set mcPlaying to 0
            if playing then set mcPlaying to 1
            return {mcPlaying, slide number of current slide of front document, count of slides of front document}
            """
        case .powerpoint:
            body = """
            if (count of presentations) is 0 then return {0, 0, 0}
            set mcCount to count of slides of active presentation
            if (count of slide show windows) is 0 then return {0, 1, mcCount}
            try
            set mcAt to slide index of slide of slide show view of slide show window 1
            on error
            set mcAt to current show position of slide show view of slide show window 1
            end try
            return {1, mcAt, mcCount}
            """
        }
        guard let r = run(body, app), r.numberOfItems == 3 else { return nil }
        return State(playing: r.atIndex(1)?.int32Value == 1, slide: Int(r.atIndex(2)?.int32Value ?? 0), count: Int(r.atIndex(3)?.int32Value ?? 0))
    }

    /// The speaker notes of every slide, in order. Script names start with mc because
    /// PowerPoint and Keynote already use short words such as "out" for themselves.
    func notes() -> [String]? {
        guard let app else { return nil }
        let body: String
        switch app.kind {
        case .keynote:
            body = """
            set mcNotes to {}
            repeat with mcSlide in slides of front document
            set end of mcNotes to (presenter notes of mcSlide) as text
            end repeat
            return mcNotes
            """
        case .powerpoint:
            body = """
            set mcNotes to {}
            repeat with mcIndex from 1 to count of slides of active presentation
            set mcText to ""
            try
            set mcText to (content of text range of text frame of place holder 2 of notes page of slide mcIndex of active presentation) as text
            end try
            if mcText is "" then
            repeat with mcShape from 1 to count of shapes of notes page of slide mcIndex of active presentation
            try
            set mcPart to (content of text range of text frame of shape mcShape of notes page of slide mcIndex of active presentation) as text
            if (length of mcPart) > (length of mcText) then set mcText to mcPart
            end try
            end repeat
            end if
            set end of mcNotes to mcText
            end repeat
            return mcNotes
            """
        }
        guard let r = run(body, app), r.numberOfItems > 0 else { return nil }
        return (1...r.numberOfItems).map { r.atIndex($0)?.stringValue ?? "" }
    }

    /// Moves to a slide and checks it got there. A clip that waits for a click swallows
    /// the first press, so this presses again until the slide number really changes.
    func go(to target: Int) {
        moving?.cancel()
        moving = Task {
            for attempt in 0..<8 {
                guard !Task.isCancelled, let now = state(), let app, now.slide != target else { return }
                press(forward: target > now.slide, app, attempt: attempt)
                for _ in 0..<8 {
                    try? await Task.sleep(nanoseconds: 90_000_000)
                    if Task.isCancelled { return }
                    if let later = state(), later.slide != now.slide { break }
                }
            }
        }
    }

    private func press(forward: Bool, _ app: App, attempt: Int) {
        let word = forward ? "next" : "previous"
        switch app.kind {
        case .powerpoint:
            if run("go to \(word) slide (slide show view of slide show window 1)", app) == nil { arrow(forward, app) }
        case .keynote:
            // Keynote takes this command on the document or on the app, depending on how the show is playing.
            switch attempt % 3 {
            case 0: if run("tell front document to show \(word)", app) == nil { _ = run("show \(word)", app) }
            case 1: _ = run("show \(word)", app)
            default: arrow(forward, app)
            }
        }
    }

    private func arrow(_ forward: Bool, _ app: App) {
        guard AXIsProcessTrusted() else { return }
        for down in [true, false] {
            CGEvent(keyboardEventSource: nil, virtualKey: forward ? 124 : 123, keyDown: down)?.postToPid(app.pid)
        }
    }

    private func run(_ body: String, _ app: App) -> NSAppleEventDescriptor? {
        let source = "with timeout of 3 seconds\ntell application id \"\(app.bundle)\"\n\(body)\nend tell\nend timeout"
        let script = compiled[source] ?? NSAppleScript(source: source)
        compiled[source] = script
        var error: NSDictionary?
        let result = script?.executeAndReturnError(&error)
        if let error {
            let code = error[NSAppleScript.errorNumber] as? Int ?? 0
            problem = code == -1743
                ? "Allow Murshid Cue to control \(app.name) in System Settings > Privacy & Security > Automation."
                : "\(app.name): \(error[NSAppleScript.errorMessage] as? String ?? "error \(code)")"
            return nil
        }
        problem = nil
        return result
    }
}
