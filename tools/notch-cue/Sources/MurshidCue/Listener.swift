import AVFoundation
import Speech

/// Turns audio at any sample rate into 16 kHz mono.
final class Resampler {
    private let converter: AVAudioConverter
    private let input: AVAudioFormat
    static let output = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 16_000, channels: 1, interleaved: false)!

    init?(rate: Double) {
        guard let input = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: rate, channels: 1, interleaved: false),
              let converter = AVAudioConverter(from: input, to: Self.output) else { return nil }
        self.input = input
        self.converter = converter
    }

    func run(_ samples: [Float]) -> [Float] {
        guard !samples.isEmpty,
              let source = AVAudioPCMBuffer(pcmFormat: input, frameCapacity: AVAudioFrameCount(samples.count)),
              let target = AVAudioPCMBuffer(pcmFormat: Self.output,
                                            frameCapacity: AVAudioFrameCount(Double(samples.count) * 16_000 / input.sampleRate) + 64)
        else { return [] }
        source.frameLength = AVAudioFrameCount(samples.count)
        samples.withUnsafeBufferPointer { source.floatChannelData![0].update(from: $0.baseAddress!, count: samples.count) }
        var used = false
        var failure: NSError?
        converter.convert(to: target, error: &failure) { _, status in
            if used { status.pointee = .noDataNow; return nil }
            used = true
            status.pointee = .haveData
            return source
        }
        return Array(UnsafeBufferPointer(start: target.floatChannelData![0], count: Int(target.frameLength)))
    }
}

/// Hands over what the microphone picks up, already as 16 kHz mono.
final class MicrophoneSamples: NSObject, AVCaptureAudioDataOutputSampleBufferDelegate {
    private let onSamples: ([Float]) -> Void
    init(onSamples: @escaping ([Float]) -> Void) { self.onSamples = onSamples }

    func captureOutput(_ output: AVCaptureOutput, didOutput buffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard buffer.isValid, let block = CMSampleBufferGetDataBuffer(buffer) else { return }
        let bytes = CMBlockBufferGetDataLength(block)
        var samples = [Float](repeating: 0, count: bytes / MemoryLayout<Float>.size)
        guard !samples.isEmpty else { return }
        let status = samples.withUnsafeMutableBytes {
            CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: $0.count, destination: $0.baseAddress!)
        }
        if status == kCMBlockBufferNoErr { onSamples(samples) }
    }
}

/// Listens to the microphone and the Mac's own sound (the other person on a call),
/// and turns both into text with Apple's speech recognition.
final class Listener {
    enum Event {
        case text(String)
        case level(Float)
        case problem(String)
        case call(Bool)
    }

    var onEvent: (Event) -> Void = { _ in }

    private let queue = DispatchQueue(label: "cue.audio")
    private var microphone: (session: AVCaptureSession, samples: MicrophoneSamples)?
    private var observers: [NSObjectProtocol] = []
    private let recogniser = SFSpeechRecognizer(locale: Locale(identifier: "en-US"))
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var opened = Date()
    private var turn = 0
    private var failures = 0
    private var running = false
    private var phrases: [String] = []
    private var system: SystemAudio?
    private var call: [Float] = []

    private func send(_ event: Event) { DispatchQueue.main.async { self.onEvent(event) } }

    // MARK: Start and stop

    func start(phrases: [String], hearCall: Bool) {
        begin(phrases)
        startMicrophone()
        guard hearCall else { return }
        let audio = SystemAudio { [weak self] samples in
            self?.queue.async { self?.call += samples }
        }
        system = audio
        Task {
            do {
                try await audio.start()
                self.send(.call(true))
            } catch {
                self.send(.call(false))
            }
        }
    }

    /// Plays an audio file through the same path as the microphone. Used for testing.
    func start(phrases: [String], file: URL, finished: @escaping () -> Void) throws {
        let audio = try AVAudioFile(forReading: file)
        guard let buffer = AVAudioPCMBuffer(pcmFormat: audio.processingFormat, frameCapacity: AVAudioFrameCount(audio.length)),
              let resampler = Resampler(rate: audio.processingFormat.sampleRate) else { return }
        try audio.read(into: buffer)
        let samples = resampler.run(Self.mono(buffer))
        begin(phrases)
        DispatchQueue.global().async {
            for start in stride(from: 0, to: samples.count, by: 1600) {
                let piece = Array(samples[start..<min(start + 1600, samples.count)])
                self.queue.async { self.hear(piece) }
                Thread.sleep(forTimeInterval: 0.1)
            }
            Thread.sleep(forTimeInterval: 3)
            DispatchQueue.main.async(execute: finished)
        }
    }

    func stop() {
        stopMicrophone()
        system?.stop()
        system = nil
        queue.async {
            self.running = false
            self.turn += 1
            self.request?.endAudio()
            self.task?.cancel()
            self.request = nil
            self.task = nil
            self.call = []
        }
    }

    private func begin(_ phrases: [String]) {
        queue.async {
            self.phrases = phrases
            self.running = true
            self.failures = 0
            self.open()
        }
    }

    // MARK: Microphone

    /// A capture session shares the microphone with a call, and keeps working when the call
    /// changes the device or its sample rate. AVAudioEngine throws an exception there, which quits the app.
    private func startMicrophone() {
        guard let device = AVCaptureDevice.default(for: .audio) else {
            send(.problem("No microphone found."))
            return
        }
        let session = AVCaptureSession()
        let output = AVCaptureAudioDataOutput()
        output.audioSettings = [
            AVFormatIDKey: kAudioFormatLinearPCM,
            AVSampleRateKey: 16_000,
            AVNumberOfChannelsKey: 1,
            AVLinearPCMBitDepthKey: 32,
            AVLinearPCMIsFloatKey: true,
            AVLinearPCMIsBigEndianKey: false,
            AVLinearPCMIsNonInterleaved: false,
        ]
        do {
            let input = try AVCaptureDeviceInput(device: device)
            guard session.canAddInput(input), session.canAddOutput(output) else {
                send(.problem("The microphone didn't start."))
                return
            }
            session.addInput(input)
            session.addOutput(output)
        } catch {
            send(.problem("The microphone didn't start: \(error.localizedDescription)"))
            return
        }
        let samples = MicrophoneSamples { [weak self] in self?.hear($0) }
        output.setSampleBufferDelegate(samples, queue: queue)
        microphone = (session, samples)
        let centre = NotificationCenter.default
        observers = [
            centre.addObserver(forName: Notification.Name("AVCaptureSessionRuntimeErrorNotification"), object: session, queue: .main) { [weak self] _ in self?.restartMicrophone() },
            centre.addObserver(forName: Notification.Name("AVCaptureDeviceWasDisconnectedNotification"), object: device, queue: .main) { [weak self] _ in self?.restartMicrophone() },
        ]
        DispatchQueue.global(qos: .userInitiated).async { session.startRunning() }
    }

    private func restartMicrophone() {
        guard microphone != nil else { return }
        stopMicrophone()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.startMicrophone() }
    }

    private func stopMicrophone() {
        observers.forEach { NotificationCenter.default.removeObserver($0) }
        observers = []
        guard let session = microphone?.session else { return }
        microphone = nil
        DispatchQueue.global(qos: .userInitiated).async { session.stopRunning() }
    }

    static func mono(_ buffer: AVAudioPCMBuffer) -> [Float] {
        guard let data = buffer.floatChannelData else { return [] }
        let count = Int(buffer.frameLength), step = buffer.stride
        return (0..<count).map { data[0][$0 * step] }
    }

    // MARK: Mixing and recognition. Everything below runs on `queue`.

    private func hear(_ microphone: [Float]) {
        guard running, !microphone.isEmpty else { return }
        var mix = microphone
        if call.count > 8000 { call.removeFirst(call.count - 3200) }
        let count = min(mix.count, call.count)
        if count > 0 {
            let other = Array(call.prefix(count))
            call.removeFirst(count)
            // While the other person talks, turn the microphone down so their echo doesn't double up.
            let loud = Self.level(other) > 0.01
            for i in 0..<count { mix[i] = max(-1, min(1, mix[i] * (loud ? 0.35 : 1) + other[i])) }
        }
        send(.level(Self.level(mix)))
        if let recogniser, !recogniser.supportsOnDeviceRecognition, Date().timeIntervalSince(opened) > 50 { open() }
        guard let buffer = AVAudioPCMBuffer(pcmFormat: Resampler.output, frameCapacity: AVAudioFrameCount(mix.count)) else { return }
        buffer.frameLength = AVAudioFrameCount(mix.count)
        mix.withUnsafeBufferPointer { buffer.floatChannelData![0].update(from: $0.baseAddress!, count: mix.count) }
        request?.append(buffer)
    }

    private static func level(_ samples: [Float]) -> Float {
        guard !samples.isEmpty else { return 0 }
        return (samples.reduce(0) { $0 + $1 * $1 } / Float(samples.count)).squareRoot()
    }

    private func open() {
        guard running else { return }
        guard let recogniser else {
            send(.problem("Speech recognition isn't available for English on this Mac."))
            return
        }
        turn += 1
        let mine = turn
        request?.endAudio()
        task?.cancel()
        let next = SFSpeechAudioBufferRecognitionRequest()
        next.shouldReportPartialResults = true
        next.taskHint = .dictation
        next.contextualStrings = phrases
        next.requiresOnDeviceRecognition = recogniser.supportsOnDeviceRecognition
        request = next
        opened = Date()
        task = recogniser.recognitionTask(with: next) { [weak self] result, error in
            guard let self else { return }
            let text = result?.bestTranscription.formattedString
            let done = result?.isFinal ?? false
            self.queue.async { self.received(mine, text: text, done: done, error: error as NSError?) }
        }
    }

    private func received(_ from: Int, text: String?, done: Bool, error: NSError?) {
        guard from == turn, running else { return }
        if let text, !text.isEmpty {
            failures = 0
            send(.text(text))
        }
        guard done || error != nil else { return }
        // 1110 is "no speech", which only means nobody is talking.
        if let error, error.code != 1110, Date().timeIntervalSince(opened) < 2 {
            failures += 1
            if failures == 4 {
                send(.problem(error.code == 201 || error.code == 1700
                    ? "Turn on Dictation in System Settings > Keyboard, then press play again."
                    : "Speech recognition stopped: \(error.localizedDescription)"))
            }
        }
        let wait = failures > 3 ? 2.0 : 0.1
        queue.asyncAfter(deadline: .now() + wait) { if from == self.turn { self.open() } }
    }
}
