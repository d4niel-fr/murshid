import CoreMedia
import ScreenCaptureKit

/// The Mac's own sound output, so the app can hear the other person on Zoom even through headphones.
final class SystemAudio: NSObject, SCStreamOutput, SCStreamDelegate {
    private let onSamples: ([Float]) -> Void
    private let queue = DispatchQueue(label: "cue.system-audio")
    private let resampler = Resampler(rate: 48_000)
    private var stream: SCStream?

    init(onSamples: @escaping ([Float]) -> Void) { self.onSamples = onSamples }

    func start() async throws {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
        guard let display = content.displays.first else { throw CocoaError(.featureUnsupported) }
        let settings = SCStreamConfiguration()
        settings.capturesAudio = true
        settings.excludesCurrentProcessAudio = true
        settings.sampleRate = 48_000
        settings.channelCount = 1
        settings.width = 2
        settings.height = 2
        settings.minimumFrameInterval = CMTime(value: 1, timescale: 1)
        let filter = SCContentFilter(display: display, excludingApplications: [], exceptingWindows: [])
        let stream = SCStream(filter: filter, configuration: settings, delegate: self)
        try stream.addStreamOutput(self, type: .screen, sampleHandlerQueue: queue)
        try stream.addStreamOutput(self, type: .audio, sampleHandlerQueue: queue)
        try await stream.startCapture()
        self.stream = stream
    }

    func stop() {
        stream?.stopCapture { _ in }
        stream = nil
    }

    func stream(_ stream: SCStream, didOutputSampleBuffer buffer: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .audio, buffer.isValid else { return }
        try? buffer.withAudioBufferList { list, _ in
            guard let first = list.first, let data = first.mData else { return }
            let count = Int(first.mDataByteSize) / MemoryLayout<Float>.size
            let samples = Array(UnsafeBufferPointer(start: data.assumingMemoryBound(to: Float.self), count: count))
            if let ready = resampler?.run(samples) { onSamples(ready) }
        }
    }
}
