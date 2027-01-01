import AVFoundation
import Foundation
import Speech
import CueCore

enum EngineMessageKind {
    case info      // shown in grey
    case warning   // shown in orange, keeps listening
    case fatal     // shown in orange, listening stops
}

/// A live speech-to-text source. All callbacks arrive on the main actor.
@MainActor
protocol TranscriptionEngine: AnyObject {
    /// Every word of the current session so far, normalised (replaces the previous list).
    var onWords: (([String]) -> Void)? { get set }
    /// A new session is starting: the next `onWords` list starts again from zero.
    var onSessionRestart: (() -> Void)? { get set }
    var onMessage: ((String, EngineMessageKind) -> Void)? { get set }
    /// Microphone level, 0...1, a few times a second.
    var onLevel: ((Double) -> Void)? { get set }
    func start()
    func stop()
}

enum AudioLevel {
    /// RMS of the first channel of a buffer.
    static func rms(_ buffer: AVAudioPCMBuffer) -> Float {
        let n = Int(buffer.frameLength)
        guard n > 0 else { return 0 }
        let stride = max(1, buffer.stride)
        var sum: Float = 0
        if let data = buffer.floatChannelData {
            let ch = data[0]
            for i in 0..<n { let v = ch[i * stride]; sum += v * v }
        } else if let data = buffer.int16ChannelData {
            let ch = data[0]
            for i in 0..<n { let v = Float(ch[i * stride]) / 32768; sum += v * v }
        } else {
            return 0
        }
        let value = (sum / Float(n)).squareRoot()
        return value.isFinite ? value : 0
    }

    /// RMS to a 0...1 meter value (-50 dB ... 0 dB).
    static func meter(_ rms: Float) -> Double {
        let db = 20 * log10(Double(max(rms, 0.000_001)))
        return min(1, max(0, (db + 50) / 50))
    }
}

/// Hands microphone buffers from the audio thread to whichever recognition request is current.
final class SpeechTapBridge: @unchecked Sendable {
    private let lock = NSLock()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var peak: Float = 0

    func setRequest(_ newRequest: SFSpeechAudioBufferRecognitionRequest?) {
        lock.lock()
        request = newRequest
        lock.unlock()
    }

    /// Called on the audio thread.
    func handle(_ buffer: AVAudioPCMBuffer) {
        let level = AudioLevel.rms(buffer)
        lock.lock()
        let current = request
        peak = max(peak, level)
        lock.unlock()
        current?.append(buffer)
    }

    func takeLevel() -> Float {
        lock.lock()
        defer { lock.unlock() }
        let value = peak
        peak = 0
        return value
    }
}

/// Apple's Speech framework, on-device when the Mac supports it.
///
/// A recognition task ends after about a minute or after silence, so the engine restarts a fresh
/// request and task by itself: when a result is final, after an error, at a quiet moment once the
/// session is 30 s old, and in any case at 50 s. Each restart calls `onSessionRestart` first.
@MainActor
final class AppleSpeechEngine: TranscriptionEngine {
    var onWords: (([String]) -> Void)?
    var onSessionRestart: (() -> Void)?
    var onMessage: ((String, EngineMessageKind) -> Void)?
    var onLevel: ((Double) -> Void)?

    private let contextualStrings: [String]
    private let localeIdentifier: String
    private let bridge = SpeechTapBridge()
    private var recognizer: SFSpeechRecognizer?
    private var audioEngine: AVAudioEngine?
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var configObserver: NSObjectProtocol?
    private var watchdog: Timer?

    private var wantsToRun = false
    private var isRunning = false
    private var generation = 0
    private var restartPending = false
    private var sessionStart = Date()
    private var lastChange = Date()
    private var lastWords: [String] = []
    private var errorStreak = 0

    init(contextualStrings: [String], localeIdentifier: String) {
        self.contextualStrings = contextualStrings
        self.localeIdentifier = localeIdentifier
    }

    // MARK: - Start and stop

    func start() {
        guard !wantsToRun else { return }
        wantsToRun = true
        onMessage?("Asking for Speech Recognition and Microphone access...", .info)
        AppleSpeechEngine.requestPermissions(owner: self)
    }

    func stop() {
        wantsToRun = false
        isRunning = false
        restartPending = false
        generation += 1
        watchdog?.invalidate()
        watchdog = nil
        task?.cancel()
        task = nil
        request?.endAudio()
        request = nil
        bridge.setRequest(nil)
        stopAudio()
        onLevel?(0)
    }

    nonisolated private static func requestPermissions(owner: AppleSpeechEngine) {
        SFSpeechRecognizer.requestAuthorization { status in
            let speechAllowed = status == .authorized
            let speechState = AppleSpeechEngine.describe(status)
            AVCaptureDevice.requestAccess(for: .audio) { granted in
                Task { @MainActor in
                    owner.permissionsAnswered(speechAllowed: speechAllowed, speechState: speechState, microphone: granted)
                }
            }
        }
    }

    nonisolated private static func describe(_ status: SFSpeechRecognizerAuthorizationStatus) -> String {
        switch status {
        case .authorized: return "allowed"
        case .denied: return "turned off"
        case .restricted: return "restricted on this Mac"
        case .notDetermined: return "not decided yet"
        @unknown default: return "not available"
        }
    }

    private func permissionsAnswered(speechAllowed: Bool, speechState: String, microphone: Bool) {
        guard wantsToRun, !isRunning else { return }
        guard speechAllowed else {
            onMessage?("Speech Recognition is \(speechState) for MurshidCue. Turn it on in System Settings > Privacy & Security > Speech Recognition, then press Start.", .fatal)
            return
        }
        guard microphone else {
            onMessage?("Microphone access is off for MurshidCue. Turn it on in System Settings > Privacy & Security > Microphone, then press Start.", .fatal)
            return
        }
        let found = SFSpeechRecognizer(locale: Locale(identifier: localeIdentifier))
            ?? SFSpeechRecognizer(locale: Locale(identifier: "en-US"))
            ?? SFSpeechRecognizer(locale: Locale(identifier: "en-GB"))
        guard let found else {
            onMessage?("Speech recognition has no English model on this Mac.", .fatal)
            return
        }
        recognizer = found
        guard startAudio() else { return }
        isRunning = true
        errorStreak = 0
        if !found.isAvailable {
            onMessage?("Speech recognition says it is unavailable right now. Check the internet connection, or turn on Dictation in System Settings > Keyboard.", .warning)
        } else if found.supportsOnDeviceRecognition {
            onMessage?("Listening (on-device, \(found.locale.identifier)).", .info)
        } else {
            onMessage?("Listening (Apple servers, \(found.locale.identifier)). Needs internet.", .info)
        }
        startSession()
        startWatchdog()
    }

    // MARK: - Microphone

    private func startAudio() -> Bool {
        let engine = AVAudioEngine()
        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else {
            onMessage?("No microphone input found. Check System Settings > Sound > Input.", .fatal)
            return false
        }
        input.removeTap(onBus: 0)
        input.installTap(onBus: 0, bufferSize: 1024, format: format, block: AppleSpeechEngine.makeTap(bridge))
        engine.prepare()
        do {
            try engine.start()
        } catch {
            input.removeTap(onBus: 0)
            onMessage?("Could not start the microphone: \(error.localizedDescription)", .fatal)
            return false
        }
        audioEngine = engine
        configObserver = NotificationCenter.default.addObserver(
            forName: .AVAudioEngineConfigurationChange,
            object: engine,
            queue: .main,
            using: AppleSpeechEngine.makeConfigHandler(owner: self))
        return true
    }

    private func stopAudio() {
        if let configObserver {
            NotificationCenter.default.removeObserver(configObserver)
        }
        configObserver = nil
        if let audioEngine {
            audioEngine.inputNode.removeTap(onBus: 0)
            audioEngine.stop()
        }
        audioEngine = nil
    }

    nonisolated private static func makeTap(_ bridge: SpeechTapBridge) -> AVAudioNodeTapBlock {
        return { buffer, _ in
            bridge.handle(buffer)
        }
    }

    nonisolated private static func makeConfigHandler(owner: AppleSpeechEngine) -> @Sendable (Notification) -> Void {
        return { [weak owner] _ in
            guard let owner = owner else { return }
            Task { @MainActor in owner.audioConfigurationChanged() }
        }
    }

    /// Input device or format changed (headset plugged in, AirPods connected...): rebuild.
    private func audioConfigurationChanged() {
        guard isRunning else { return }
        onMessage?("Microphone changed. Restarting it.", .info)
        stopAudio()
        Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 400_000_000)
            guard let self else { return }
            guard self.isRunning else { return }
            if self.startAudio() {
                self.startSession()
            } else {
                self.stop()
            }
        }
    }

    // MARK: - Recognition sessions

    private func startSession() {
        guard isRunning, let recognizer else { return }
        generation += 1
        let gen = generation
        task?.cancel()
        task = nil
        request?.endAudio()

        let newRequest = SFSpeechAudioBufferRecognitionRequest()
        newRequest.shouldReportPartialResults = true
        newRequest.requiresOnDeviceRecognition = recognizer.supportsOnDeviceRecognition
        if #available(macOS 13, *) {
            newRequest.addsPunctuation = false
        }
        newRequest.contextualStrings = contextualStrings
        newRequest.taskHint = .dictation
        request = newRequest
        bridge.setRequest(newRequest)

        lastWords = []
        sessionStart = Date()
        lastChange = Date()
        onSessionRestart?()
        task = recognizer.recognitionTask(with: newRequest,
                                          resultHandler: AppleSpeechEngine.makeResultHandler(owner: self, generation: gen))
    }

    nonisolated private static func makeResultHandler(owner: AppleSpeechEngine, generation: Int)
        -> @Sendable (SFSpeechRecognitionResult?, Error?) -> Void {
        return { [weak owner] result, error in
            let text = result?.bestTranscription.formattedString
            let isFinal = result?.isFinal ?? false
            let nsError = error.map { $0 as NSError }
            let errorCode = nsError?.code
            let errorText = nsError?.localizedDescription
            guard let owner = owner else { return }
            Task { @MainActor in
                owner.handleResult(generation: generation, text: text, isFinal: isFinal,
                                   errorCode: errorCode, errorText: errorText)
            }
        }
    }

    private func handleResult(generation gen: Int, text: String?, isFinal: Bool, errorCode: Int?, errorText: String?) {
        guard isRunning, gen == generation else { return }   // a cancelled or replaced task
        if let text {
            let words = Normalizer.words(text)
            if words != lastWords {
                if TranscriptHeuristics.looksLikeRestart(previous: lastWords, current: words) {
                    onSessionRestart?()   // the recognizer started over after a pause
                }
                lastWords = words
                lastChange = Date()
                if !words.isEmpty { errorStreak = 0 }
                onWords?(words)
            }
        }
        if let errorCode {
            errorStreak += 1
            // 1110 = no speech detected, 216 / 301 = request cancelled: normal, restart quietly.
            let routine = errorCode == 1110 || errorCode == 216 || errorCode == 301
            if !routine && errorStreak >= 3 {
                onMessage?("Speech recognition keeps failing (\(errorText ?? "error \(errorCode)")). Still retrying.", .warning)
            }
            restartSoon(delay: errorStreak >= 5 ? 2.0 : 0.3)
            return
        }
        if isFinal {
            restartSoon(delay: 0)
        }
    }

    private func restartSoon(delay: Double) {
        guard !restartPending else { return }
        restartPending = true
        let gen = generation
        Task { @MainActor [weak self] in
            if delay > 0 {
                try? await Task.sleep(nanoseconds: UInt64(delay * 1_000_000_000))
            }
            guard let self else { return }
            self.restartPending = false
            guard self.isRunning, self.generation == gen else { return }
            self.startSession()
        }
    }

    // MARK: - Watchdog

    private func startWatchdog() {
        watchdog?.invalidate()
        let timer = AppleSpeechEngine.makeTimer(interval: 0.25, owner: self)
        RunLoop.main.add(timer, forMode: .common)
        watchdog = timer
    }

    nonisolated private static func makeTimer(interval: TimeInterval, owner: AppleSpeechEngine) -> Timer {
        return Timer(timeInterval: interval, repeats: true) { [weak owner] _ in
            guard let owner = owner else { return }
            Task { @MainActor in owner.tick() }
        }
    }

    private func tick() {
        guard isRunning else { return }
        onLevel?(AudioLevel.meter(bridge.takeLevel()))
        let now = Date()
        let age = now.timeIntervalSince(sessionStart)
        let quiet = now.timeIntervalSince(lastChange)
        // Restart before Apple's one-minute limit, at a pause if there is one.
        if age > 50 || (age > 30 && quiet > 0.8) {
            restartSoon(delay: 0)
        }
    }
}
