import AVFoundation
import Foundation
import CueCore

/// Collects microphone samples (first channel, input sample rate) from the audio thread.
final class SampleCollector: @unchecked Sendable {
    private let lock = NSLock()
    private var samples: [Float] = []
    private var rate: Double = 48_000
    private var peak: Float = 0

    func reset(sampleRate: Double) {
        lock.lock()
        samples.removeAll()
        rate = sampleRate
        peak = 0
        lock.unlock()
    }

    /// Called on the audio thread.
    func append(_ buffer: AVAudioPCMBuffer) {
        let n = Int(buffer.frameLength)
        guard n > 0 else { return }
        let stride = max(1, buffer.stride)
        var chunk = [Float](repeating: 0, count: n)
        if let data = buffer.floatChannelData {
            let ch = data[0]
            for i in 0..<n { chunk[i] = ch[i * stride] }
        } else if let data = buffer.int16ChannelData {
            let ch = data[0]
            for i in 0..<n { chunk[i] = Float(ch[i * stride]) / 32768 }
        } else {
            return
        }
        let level = AudioLevel.rms(buffer)
        lock.lock()
        samples.append(contentsOf: chunk)
        let cap = Int(rate * 30)   // never hold more than 30 s
        if samples.count > cap { samples.removeFirst(samples.count - cap) }
        peak = max(peak, level)
        lock.unlock()
    }

    func seconds() -> Double {
        lock.lock()
        defer { lock.unlock() }
        return rate > 0 ? Double(samples.count) / rate : 0
    }

    func take() -> (samples: [Float], sampleRate: Double) {
        lock.lock()
        defer { lock.unlock() }
        let out = samples
        samples.removeAll(keepingCapacity: true)
        return (out, rate)
    }

    func takeLevel() -> Float {
        lock.lock()
        defer { lock.unlock() }
        let value = peak
        peak = 0
        return value
    }
}

/// 16 kHz mono 16-bit PCM WAV, built in memory.
enum WAV {
    static func encode16kMono(_ samples: [Float], sampleRate: Double) -> Data {
        let outRate = 16_000.0
        let outCount = sampleRate > 0 ? Int(Double(samples.count) * outRate / sampleRate) : 0
        var pcm = [Int16](repeating: 0, count: max(0, outCount))
        if outCount > 0 && !samples.isEmpty {
            let step = sampleRate / outRate
            for i in 0..<outCount {
                // Average the input samples that fall in this output sample (a crude low-pass).
                let start = min(samples.count - 1, Int(Double(i) * step))
                let end = max(start + 1, min(samples.count, Int(Double(i + 1) * step)))
                var sum: Float = 0
                for k in start..<end { sum += samples[k] }
                var v = sum / Float(end - start)
                if !v.isFinite { v = 0 }
                v = max(-1, min(1, v))
                pcm[i] = Int16(v * 32767)
            }
        }

        var data = Data()
        func appendUInt32(_ value: UInt32) {
            var le = value.littleEndian
            withUnsafeBytes(of: &le) { data.append(contentsOf: $0) }
        }
        func appendUInt16(_ value: UInt16) {
            var le = value.littleEndian
            withUnsafeBytes(of: &le) { data.append(contentsOf: $0) }
        }
        let byteCount = UInt32(pcm.count * 2)
        data.append(Data("RIFF".utf8))
        appendUInt32(36 + byteCount)
        data.append(Data("WAVE".utf8))
        data.append(Data("fmt ".utf8))
        appendUInt32(16)          // fmt chunk size
        appendUInt16(1)           // PCM
        appendUInt16(1)           // mono
        appendUInt32(16_000)      // sample rate
        appendUInt32(32_000)      // byte rate
        appendUInt16(2)           // block align
        appendUInt16(16)          // bits per sample
        data.append(Data("data".utf8))
        appendUInt32(byteCount)
        let littleEndian = pcm.map { $0.littleEndian }
        littleEndian.withUnsafeBufferPointer { buffer in
            data.append(Data(buffer: buffer))
        }
        return data
    }
}

/// OpenAI's transcription API on ~3 s chunks of microphone audio. Slower than Apple's engine
/// (each chunk arrives a second or two after it was spoken) but often more accurate.
@MainActor
final class OpenAIEngine: TranscriptionEngine {
    var onWords: (([String]) -> Void)?
    var onSessionRestart: (() -> Void)?
    var onMessage: ((String, EngineMessageKind) -> Void)?
    var onLevel: ((Double) -> Void)?

    enum Outcome: Sendable {
        case text(String)
        case failure(String)
    }

    struct Chunk {
        let samples: [Float]
        let sampleRate: Double
    }

    static let chunkSeconds = 3.0
    static let staleAfter: TimeInterval = 6
    static let silenceRMS: Float = 0.004

    private let apiKey: String
    private let model: String
    private let prompt: String
    private let collector = SampleCollector()
    private var audioEngine: AVAudioEngine?
    private var configObserver: NSObjectProtocol?
    private var timer: Timer?

    private var wantsToRun = false
    private var isRunning = false
    private var generation = 0
    private var words: [String] = []
    private var waiting: [Chunk] = []
    private var inFlightSince: Date?

    init(apiKey: String, model: String, prompt: String) {
        self.apiKey = apiKey
        self.model = model
        self.prompt = prompt
    }

    func start() {
        guard !wantsToRun else { return }
        wantsToRun = true
        OpenAIEngine.requestMicrophone(owner: self)
    }

    func stop() {
        wantsToRun = false
        isRunning = false
        generation += 1
        timer?.invalidate()
        timer = nil
        waiting.removeAll()
        stopAudio()
        onLevel?(0)
    }

    nonisolated private static func requestMicrophone(owner: OpenAIEngine) {
        AVCaptureDevice.requestAccess(for: .audio) { granted in
            Task { @MainActor in owner.microphoneAnswered(granted) }
        }
    }

    private func microphoneAnswered(_ granted: Bool) {
        guard wantsToRun, !isRunning else { return }
        guard granted else {
            onMessage?("Microphone access is off for MurshidCue. Turn it on in System Settings > Privacy & Security > Microphone, then press Start.", .fatal)
            return
        }
        guard startAudio() else { return }
        isRunning = true
        generation += 1
        words = []
        waiting = []
        inFlightSince = nil
        onSessionRestart?()
        let t = OpenAIEngine.makeTimer(owner: self)
        RunLoop.main.add(t, forMode: .common)
        timer = t
        onMessage?("Listening (OpenAI \(model), about 3 s behind).", .info)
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
        collector.reset(sampleRate: format.sampleRate)
        input.removeTap(onBus: 0)
        input.installTap(onBus: 0, bufferSize: 4096, format: format, block: OpenAIEngine.makeTap(collector))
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
            using: OpenAIEngine.makeConfigHandler(owner: self))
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

    nonisolated private static func makeTap(_ collector: SampleCollector) -> AVAudioNodeTapBlock {
        return { buffer, _ in
            collector.append(buffer)
        }
    }

    nonisolated private static func makeConfigHandler(owner: OpenAIEngine) -> @Sendable (Notification) -> Void {
        return { [weak owner] _ in
            guard let owner = owner else { return }
            Task { @MainActor in owner.audioConfigurationChanged() }
        }
    }

    private func audioConfigurationChanged() {
        guard isRunning else { return }
        onMessage?("Microphone changed. Restarting it.", .info)
        stopAudio()
        Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 400_000_000)
            guard let self else { return }
            guard self.isRunning else { return }
            if !self.startAudio() { self.stop() }
        }
    }

    nonisolated private static func makeTimer(owner: OpenAIEngine) -> Timer {
        return Timer(timeInterval: 0.25, repeats: true) { [weak owner] _ in
            guard let owner = owner else { return }
            Task { @MainActor in owner.tick() }
        }
    }

    // MARK: - Chunks

    private func tick() {
        guard isRunning else { return }
        onLevel?(AudioLevel.meter(collector.takeLevel()))
        guard collector.seconds() >= OpenAIEngine.chunkSeconds else { return }
        let taken = collector.take()
        let chunk = Chunk(samples: taken.samples, sampleRate: taken.sampleRate)
        guard OpenAIEngine.rms(chunk.samples) >= OpenAIEngine.silenceRMS else { return }   // silence: skip, no cost
        enqueue(chunk)
    }

    private static func rms(_ samples: [Float]) -> Float {
        guard !samples.isEmpty else { return 0 }
        var sum: Float = 0
        for v in samples { sum += v * v }
        let value = (sum / Float(samples.count)).squareRoot()
        return value.isFinite ? value : 0
    }

    private func enqueue(_ chunk: Chunk) {
        if let since = inFlightSince {
            if Date().timeIntervalSince(since) > OpenAIEngine.staleAfter {
                onMessage?("OpenAI is slow to answer, so 3 s of audio were skipped.", .warning)
                return
            }
            waiting.append(chunk)
            if waiting.count > 3 { waiting.removeFirst() }
            return
        }
        send(chunk)
    }

    private func send(_ chunk: Chunk) {
        inFlightSince = Date()
        let gen = generation
        let wav = WAV.encode16kMono(chunk.samples, sampleRate: chunk.sampleRate)
        let request = makeRequest(wav: wav)
        Task { @MainActor [weak self] in
            let outcome = await OpenAIEngine.perform(request)
            self?.finished(outcome, generation: gen)
        }
    }

    private func finished(_ outcome: Outcome, generation gen: Int) {
        guard gen == generation else { return }   // stopped or restarted meanwhile
        inFlightSince = nil
        guard isRunning else { return }
        switch outcome {
        case .text(let text):
            let newWords = Normalizer.words(text)
            if !newWords.isEmpty {
                words.append(contentsOf: newWords)
                onWords?(words)
            }
        case .failure(let message):
            onMessage?(message, .warning)
        }
        if !waiting.isEmpty {
            send(waiting.removeFirst())
        }
    }

    private func makeRequest(wav: Data) -> URLRequest {
        let boundary = "MurshidCue-\(UUID().uuidString)"
        // The URL literal is valid, so this cannot fail.
        var request = URLRequest(url: URL(string: "https://api.openai.com/v1/audio/transcriptions")!)
        request.httpMethod = "POST"
        request.timeoutInterval = 20
        request.setValue("Bearer \(apiKey)", forHTTPHeaderField: "Authorization")
        request.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")

        var body = Data()
        func field(_ name: String, _ value: String) {
            body.append(Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"\(name)\"\r\n\r\n\(value)\r\n".utf8))
        }
        field("model", model)
        field("language", "en")
        field("response_format", "json")
        if !prompt.isEmpty { field("prompt", prompt) }
        body.append(Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"file\"; filename=\"chunk.wav\"\r\nContent-Type: audio/wav\r\n\r\n".utf8))
        body.append(wav)
        body.append(Data("\r\n--\(boundary)--\r\n".utf8))
        request.httpBody = body
        return request
    }

    /// Runs off the main actor. Error texts never include the key.
    nonisolated private static func perform(_ request: URLRequest) async -> Outcome {
        do {
            let (data, response) = try await URLSession.shared.data(for: request)
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
            if status == 200 {
                if let text = json?["text"] as? String { return .text(text) }
                return .failure("OpenAI answered without any text.")
            }
            if status == 401 {
                return .failure("OpenAI rejected the API key (401). Set it again from the menu bar.")
            }
            if status == 429 {
                return .failure("OpenAI rate limit or quota reached (429).")
            }
            if let error = json?["error"] as? [String: Any], let message = error["message"] as? String {
                return .failure("OpenAI error \(status): \(message)")
            }
            return .failure("OpenAI error \(status).")
        } catch {
            return .failure("OpenAI request failed: \(error.localizedDescription)")
        }
    }
}
