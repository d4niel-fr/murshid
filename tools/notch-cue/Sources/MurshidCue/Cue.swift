import AppKit
import AVFoundation
import CueCore
import Speech

/// Holds the script, listens, and moves the slides. When the script puts someone on a timer there
/// are no slides: it goes line by line, and counts down for the lines of whoever isn't there.
@MainActor
final class Cue: ObservableObject {
    @Published private(set) var slides: [Slide] = []
    @Published private(set) var slide = 0
    @Published private(set) var spoken = 0
    @Published private(set) var heard = ""
    @Published private(set) var level: Float = 0
    @Published private(set) var listening = false
    @Published private(set) var message: String?
    @Published private(set) var hearsZoom = false
    /// Seconds left on the timer. Nil while it's a line to read.
    @Published private(set) var left: Double?
    @Published private(set) var done = false
    @Published private(set) var timed: Set<String> = []
    var solo: Bool { !timed.isEmpty }
    @Published var wantsZoom = UserDefaults.standard.object(forKey: "zoom") as? Bool ?? true {
        didSet { UserDefaults.standard.set(wantsZoom, forKey: "zoom") }
    }

    var onMove: (Int) -> Void = { _ in }
    let deck = Deck()
    private let listener = Listener()
    private var tracker = Tracker(slides: [])
    private var pending: Task<Void, Never>?
    private var pendingTarget: Int?
    private var poll: Timer?
    private var clock: Timer?
    private var quiet: Task<Void, Never>?
    private var lastSeen: Int?
    private var lastMove = Date.distantPast
    private var usesDeck = true
    /// True while the script comes from the app or a file, so opening slides doesn't replace it.
    private var ownScript = false

    /// The script to start with: the one saved on this Mac, or the one packed inside the app.
    static let packed: String? = {
        let saved = FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent("Library/Application Support/Murshid Cue/script.txt")
        if let text = try? String(contentsOf: saved, encoding: .utf8), !readScript(text).isEmpty { return text }
        return Bundle.main.url(forResource: "script", withExtension: "txt").flatMap { try? String(contentsOf: $0, encoding: .utf8) }
    }()
    static let builtIn: [Slide] = packed.map(readScript) ?? []

    init() {
        listener.onEvent = { [weak self] event in MainActor.assumeIsolated { self?.received(event) } }
    }

    // MARK: Script

    func use(_ slides: [Slide], timed: Set<String> = []) {
        self.timed = timed
        // With a timer, every line is a step of its own.
        self.slides = timed.isEmpty ? slides : slides.flatMap(\.lines).map { Slide(lines: [$0]) }
        tracker = Tracker(slides: self.slides.map(\.text), alone: solo)
        done = false
        refresh()
        setTimer()
    }

    /// Shows the script packed inside the app. False when there isn't one.
    @discardableResult
    func useBuiltIn() -> Bool {
        guard let text = Self.packed, !Self.builtIn.isEmpty else { return false }
        if solo { stop() }
        ownScript = true
        use(Self.builtIn, timed: timedSpeakers(text))
        if solo { message = nil } else { findSlides() }
        return true
    }

    /// The presentation's number for a slide in the script. They differ when some slides are hidden.
    private func number(_ index: Int) -> Int { slides.indices.contains(index) ? slides[index].number ?? index + 1 : index + 1 }

    /// The script's place for a slide in the presentation, or the one before it if the script leaves it out.
    private func index(of number: Int) -> Int { slides.indices.last { self.number($0) <= number } ?? 0 }

    /// Keeps the script as it is and lines it up with the open presentation.
    private func findSlides() {
        guard let state = deck.state() else {
            message = deck.problem ?? "Open the slides, then start the slideshow."
            return
        }
        lastSeen = state.slide
        tracker.jump(to: index(of: state.slide))
        refresh()
        if state.count < number(slides.count - 1) {
            message = "The script goes up to slide \(number(slides.count - 1)) but \(deck.app?.name ?? "the presentation") has \(state.count)."
        } else {
            message = state.playing ? nil : "Now start the slideshow."
        }
    }

    /// Reads the script out of the open presentation's speaker notes.
    @discardableResult
    func loadFromDeck() -> Bool {
        guard let state = deck.state() else {
            message = deck.problem ?? "Open the slides in Keynote or PowerPoint, then press play."
            return false
        }
        guard let notes = deck.notes() else {
            message = deck.problem ?? "Couldn't read the notes in \(deck.app?.name ?? "the slides")."
            return false
        }
        let read = notes.map(Slide.init(notes:))
        guard read.contains(where: { !$0.lines.isEmpty }) else {
            message = "These slides have no speaker notes. Use the menu to open the script file."
            return false
        }
        ownScript = false
        use(read)
        tracker.jump(to: state.slide - 1)
        lastSeen = state.slide
        refresh()
        message = state.playing ? nil : "Script loaded. Now start the slideshow."
        return true
    }

    func load(file: URL) {
        guard let text = try? String(contentsOf: file, encoding: .utf8) else { message = "Couldn't open that file."; return }
        let read = readScript(text)
        guard !read.isEmpty else { message = "That file has no slides. Start each one with # and its number."; return }
        if solo { stop() }
        ownScript = true
        use(read, timed: timedSpeakers(text))
        UserDefaults.standard.set(text, forKey: "script")
        message = nil
    }

    // MARK: Listening

    func toggle() { listening ? stop() : start() }

    private func start() {
        message = nil
        if solo {
            if done { go(to: 0) }
        } else if ownScript {
            findSlides()
        } else if !loadFromDeck() {
            guard let saved = UserDefaults.standard.string(forKey: "script") else { return }
            if slides.isEmpty { use(readScript(saved)) }
        }
        Task {
            guard await allowed() else { return }
            let hearCall = wantsZoom && !solo
            if hearCall, !CGPreflightScreenCaptureAccess() { CGRequestScreenCaptureAccess() }
            listener.start(phrases: phrases, hearCall: hearCall)
            begin()
        }
    }

    private func begin() {
        listening = true
        guard solo else { return }
        tracker.forget()
        runTimer()
    }

    func stop() {
        listener.stop()
        pending?.cancel()
        pendingTarget = nil
        quiet?.cancel()
        clock?.invalidate()
        listening = false
        hearsZoom = false
        level = 0
    }

    /// Plays a recording through the recogniser instead of the microphone. Used for testing.
    func rehearse(file: URL, finished: @escaping () -> Void) throws {
        usesDeck = false
        try listener.start(phrases: phrases, file: file, finished: finished)
        begin()
    }

    /// Shows the island mid-line without a microphone. Used for testing.
    func preview(hearing text: String) {
        listening = true
        hearsZoom = true
        received(.text(text))
    }

    /// Off the main actor, because the reply arrives on another thread.
    private nonisolated static func speechAccess() async -> SFSpeechRecognizerAuthorizationStatus {
        await withCheckedContinuation { reply in
            SFSpeechRecognizer.requestAuthorization { @Sendable status in reply.resume(returning: status) }
        }
    }

    private func allowed() async -> Bool {
        guard await Self.speechAccess() == .authorized else {
            message = "Allow Speech Recognition in System Settings > Privacy & Security."
            return false
        }
        guard await AVCaptureDevice.requestAccess(for: .audio) else {
            message = "Allow the Microphone in System Settings > Privacy & Security."
            return false
        }
        return true
    }

    /// Longer and unusual words from the script, so the recogniser expects them.
    private var phrases: [String] {
        var seen = Set<String>()
        let words = slides.flatMap { $0.text.components(separatedBy: CharacterSet.alphanumerics.inverted) }
        return Array(words.filter { $0.count >= 5 || ($0.count >= 2 && $0.first!.isUppercase) }
            .filter { seen.insert($0.lowercased()).inserted }.prefix(100))
    }

    private func received(_ event: Listener.Event) {
        switch event {
        case .level(let value): level = value
        case .problem(let text): message = text
        case .call(let on):
            hearsZoom = on
            if !on { message = "Can't hear the call yet. Turn on Murshid Cue in Privacy & Security > Screen & System Audio Recording, then reopen it." }
        case .text(let text):
            guard listening else { return }
            if left != nil { tracker.ignore(text); return }
            heard = text.split(separator: " ").suffix(9).joined(separator: " ")
            switch tracker.hear(text) {
            case .stay:
                break
            case .now(let target):
                pending?.cancel()
                pendingTarget = nil
                advance(to: target)
            case .soon(let target):
                guard pendingTarget != target else { break }
                pendingTarget = target
                pending?.cancel()
                pending = Task {
                    try? await Task.sleep(nanoseconds: 550_000_000)
                    guard !Task.isCancelled, pendingTarget == target else { return }
                    pendingTarget = nil
                    advance(to: target)
                }
            }
            refresh()
            quiet?.cancel()
            guard solo, left == nil, tracker.almost else { return }
            let line = slide
            quiet = Task {
                try? await Task.sleep(nanoseconds: 2_500_000_000)
                guard !Task.isCancelled, listening, slide == line, left == nil else { return }
                advance(to: line + 1)
            }
        }
    }

    // MARK: Moving

    private func advance(to index: Int) {
        guard index > tracker.slide else { return }
        if solo { go(to: index); return }
        tracker.show(index)
        lastMove = Date()
        refresh()
        onMove(index)
        if usesDeck { deck.go(to: number(index)) }
    }

    /// Goes to a line when there are no slides. Past the last line, the script is done.
    private func go(to index: Int) {
        pending?.cancel()
        pendingTarget = nil
        quiet?.cancel()
        heard = ""
        done = index >= slides.count
        if done {
            stop()
            left = nil
            return
        }
        tracker.jump(to: index)
        refresh()
        setTimer()
        onMove(index)
    }

    /// Puts the full time on the timer for the lines of whoever isn't there.
    private func setTimer() {
        clock?.invalidate()
        guard solo, !done, slides.indices.contains(slide), let line = slides[slide].lines.first, timed.contains(line.who) else {
            left = nil
            return
        }
        left = readingTime(line.text)
        runTimer()
    }

    private func runTimer() {
        clock?.invalidate()
        guard listening, let from = left else { return }
        let end = Date().addingTimeInterval(from)
        let ticking = Timer(timeInterval: 0.05, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.tick(until: end) }
        }
        RunLoop.main.add(ticking, forMode: .common)
        clock = ticking
    }

    private func tick(until end: Date) {
        let now = end.timeIntervalSinceNow
        if now > 0 { left = now } else { go(to: slide + 1) }
    }

    /// The line to read after the timer.
    var nextToRead: Line? {
        slides.dropFirst(slide + 1).compactMap { $0.lines.first }.first { !timed.contains($0.who) }
    }

    /// Who speaks after the current part. Nil at the end of the script.
    var next: String? {
        neighbour(1, in: slides, slide: slide, spoken: spoken).map { place in
            let lines = slides[place.slide].lines
            return lines.indices.contains(place.line) ? lines[place.line].who : ""
        }
    }

    /// The back and next buttons: one person's part at a time, moving the slide when it runs out.
    func step(_ by: Int) {
        if solo {
            let target = done ? slides.count - (by < 0 ? 1 : 0) : slide + by
            if target >= 0 { go(to: target) }
            return
        }
        guard let place = neighbour(by, in: slides, slide: tracker.slide, spoken: tracker.spokenInSlide) else { return }
        pending?.cancel()
        pendingTarget = nil
        let moves = place.slide != tracker.slide
        tracker.jump(to: place.slide, word: slides[place.slide].lines.prefix(place.line).reduce(0) { $0 + $1.length })
        heard = ""
        refresh()
        guard moves else { return }
        lastMove = Date()
        deck.go(to: number(place.slide))
        if let problem = deck.problem { message = problem }
    }

    /// Watches the slideshow, so changing slides by hand moves the script too.
    func watch() {
        poll = Timer.scheduledTimer(withTimeInterval: 0.7, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.look() }
        }
    }

    private func look() {
        guard !solo, !slides.isEmpty, let state = deck.state() else { return }
        defer { lastSeen = state.slide }
        if listening, state.playing, message?.hasSuffix("start the slideshow.") == true { message = nil }
        guard let lastSeen, lastSeen != state.slide, index(of: state.slide) != tracker.slide,
              Date().timeIntervalSince(lastMove) > 1.6 else { return }
        pending?.cancel()
        pendingTarget = nil
        tracker.jump(to: index(of: state.slide))
        refresh()
    }

    private func refresh() {
        slide = tracker.slide
        spoken = tracker.spokenInSlide
    }
}
