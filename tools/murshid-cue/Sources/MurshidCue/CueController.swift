import AppKit
import CueCore

/// Ties the speech engine, the cue matcher, the slide sender and the panel together.
@MainActor
final class CueController {
    let model = CueModel()
    let slides = SlideController()
    private let clicker = ClickerMonitor()

    private(set) var script: PitchScript
    private(set) var scriptName: String
    private var matcher: CueMatcher
    private var engine: (any TranscriptionEngine)?
    private(set) var isListening = false

    /// Words carried over from the previous recognition session (see CueMatcher.unconsumedWords).
    private var carry: [String] = []
    /// Words of the current recognition session.
    private var sessionWords: [String] = []

    /// Called after every state change (the status bar title follows it).
    var onStateChange: (() -> Void)?

    init(script: PitchScript, scriptName: String) {
        self.script = script
        self.scriptName = scriptName
        self.matcher = CueMatcher(script: script)
        slides.mode = Settings.sendMode
        slides.onProblem = { [weak self] text in
            self?.model.problem = text
        }
        clicker.onPress = { [weak self] forward, code, marker in
            self?.presenterPressed(forward: forward, code: code, marker: marker)
        }
        model.onPrevious = { [weak self] in self?.manualPrevious() }
        model.onNext = { [weak self] in self?.manualNext() }
        model.onToggleListening = { [weak self] in self?.toggleListening() }
        refresh()
    }

    private var heardCount: Int { carry.count + sessionWords.count }

    // MARK: - Listening

    func toggleListening() {
        if isListening { stopListening() } else { startListening() }
    }

    func startListening() {
        guard !isListening else { return }
        model.problem = ""
        let newEngine: any TranscriptionEngine
        switch Settings.engine {
        case .apple:
            newEngine = AppleSpeechEngine(contextualStrings: ScriptLoader.contextualStrings(for: script),
                                          localeIdentifier: Settings.speechLocale)
        case .openai:
            guard let key = Settings.openAIKey else {
                model.problem = "The OpenAI engine needs an API key: menu bar > Cue > Set OpenAI API key..., or switch the engine to Apple."
                refresh()
                return
            }
            newEngine = OpenAIEngine(apiKey: key, model: Settings.openAIModel,
                                     prompt: ScriptLoader.transcriptionPrompt(for: script))
        }
        newEngine.onWords = { [weak self] words in self?.heard(words) }
        newEngine.onSessionRestart = { [weak self] in self?.sessionRestarted() }
        newEngine.onMessage = { [weak self] text, kind in self?.engineMessage(text, kind) }
        newEngine.onLevel = { [weak self] level in self?.model.level = level }
        engine = newEngine
        carry = []
        sessionWords = []
        matcher.newSession()
        isListening = true

        if Settings.sendMode == .frontmost && Settings.autoAdvance && !slides.checkAccessibility(prompt: true) {
            model.problem = SlideController.accessibilityHint
        } else if Settings.followKeys && !slides.checkAccessibility(prompt: false) {
            model.problem = "To follow your own arrow keys or clicker, allow MurshidCue in System Settings > Privacy & Security > Accessibility."
        }
        if Settings.followKeys { clicker.start() }
        refresh()
        newEngine.start()
    }

    func stopListening() {
        let old = engine
        engine = nil
        isListening = false
        old?.stop()
        clicker.stop()
        model.level = 0
        model.cueHeard = false
        model.info = "Stopped. Press Start to listen again."
        refresh()
    }

    private func engineMessage(_ text: String, _ kind: EngineMessageKind) {
        switch kind {
        case .info:
            model.info = text
        case .warning:
            model.problem = text
        case .fatal:
            stopListening()
            model.problem = text
        }
    }

    private func sessionRestarted() {
        carry = matcher.unconsumedWords(of: carry + sessionWords)
        sessionWords = []
        matcher.newSession()
    }

    private func heard(_ words: [String]) {
        guard isListening else { return }
        sessionWords = words
        let all = carry + words
        model.heard = all.suffix(10).joined(separator: " ")
        if Settings.autoAdvance {
            let before = matcher.slideIndex
            if case .advance(let to) = matcher.update(sessionWords: all) {
                let steps = max(1, to - before)
                for _ in 0..<steps { slides.next() }
                if Settings.playSound { NSSound(named: NSSound.Name("Tink"))?.play() }
                model.cueHeard = false
                if model.problem.hasPrefix("Speech recognition keeps failing") { model.problem = "" }
            }
        } else {
            // Auto-advance off: only show that the cue was heard. The presenter moves the slide,
            // and the matcher follows the key press or the panel button.
            var probe = matcher
            if case .advance = probe.update(sessionWords: all) {
                model.cueHeard = true
            }
        }
        refresh()
    }

    // MARK: - Moving by hand

    func manualNext() {
        slides.next()
        move(to: matcher.slideIndex + 1)
    }

    func manualPrevious() {
        slides.previous()
        move(to: matcher.slideIndex - 1)
    }

    /// Back to slide 1 in the follower only (start the slideshow from slide 1 yourself).
    func resetToFirstSlide() {
        move(to: 0)
        model.problem = ""
    }

    private func move(to index: Int) {
        matcher.jump(to: index, sessionWordCount: heardCount)
        model.cueHeard = false
        refresh()
    }

    /// The presenter pressed next or previous on the keyboard or a clicker.
    private func presenterPressed(forward: Bool, code: UInt16, marker: Int64) {
        guard isListening else { return }
        if slides.isOwnKey(code: code, marker: marker) { return }
        move(to: matcher.slideIndex + (forward ? 1 : -1))
        model.info = forward ? "Followed your next key." : "Followed your previous key."
    }

    // MARK: - Settings

    func setEngine(_ kind: EngineKind) {
        Settings.engine = kind
        restartIfListening()
        refresh()
    }

    func setSendMode(_ mode: SendMode) {
        Settings.sendMode = mode
        slides.mode = mode
        model.problem = ""
        if mode == .frontmost && !slides.checkAccessibility(prompt: true) {
            model.problem = SlideController.accessibilityHint
        }
        refresh()
    }

    func setAutoAdvance(_ on: Bool) {
        Settings.autoAdvance = on
        model.cueHeard = false
        refresh()
    }

    func setFollowKeys(_ on: Bool) {
        Settings.followKeys = on
        if on && isListening { clicker.start() } else { clicker.stop() }
        refresh()
    }

    func setPlaySound(_ on: Bool) {
        Settings.playSound = on
        refresh()
    }

    func keyChanged() {
        if Settings.engine == .openai { restartIfListening() }
        refresh()
    }

    func load(script newScript: PitchScript, name: String) {
        let wasListening = isListening
        if wasListening { stopListening() }
        script = newScript
        scriptName = name
        matcher = CueMatcher(script: newScript)
        carry = []
        sessionWords = []
        model.problem = ""
        model.info = "Loaded \(name) (\(newScript.slides.count) slides)."
        if wasListening { startListening() }
        refresh()
    }

    private func restartIfListening() {
        guard isListening else { return }
        stopListening()
        startListening()
    }

    // MARK: - Panel state

    func refresh() {
        let slide = matcher.currentSlide
        let isLast = matcher.slideIndex >= script.slides.count - 1
        model.slideNumber = matcher.slideIndex + 1
        model.slideCount = script.slides.count
        model.headline = slide.headline
        if let cue = slide.advance_cue, !cue.isEmpty {
            model.cue = cue
        } else {
            model.cue = isLast ? "Last slide" : "No cue on this slide: move it by hand"
        }
        model.listening = isListening
        model.autoAdvance = Settings.autoAdvance
        model.engineLabel = Settings.engine.shortTitle
        model.modeLabel = Settings.sendMode.shortTitle
        model.reason = matcher.lastReason?.rawValue ?? ""
        onStateChange?()
    }
}
