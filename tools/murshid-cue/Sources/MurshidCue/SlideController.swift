import AppKit
import ApplicationServices
import Foundation

/// All AppleScript runs on this one serial queue, never on the main thread.
private let appleScriptQueue = DispatchQueue(label: "com.murshid.cue.applescript", qos: .userInitiated)

/// Marks the key events MurshidCue posts, so the clicker monitor can ignore them.
private let ownEventMarker: Int64 = 0x4D43_5545   // "MCUE"

/// Sends "next slide" and "previous slide" to the presentation.
@MainActor
final class SlideController {
    var mode: SendMode = .frontmost
    /// Something went wrong or needs the user (shown in the panel).
    var onProblem: ((String) -> Void)?

    private var ownPresses: [(code: UInt16, at: Date)] = []

    static let rightArrow: CGKeyCode = 124
    static let leftArrow: CGKeyCode = 123

    func next() { send(forward: true) }
    func previous() { send(forward: false) }

    private func send(forward: Bool) {
        switch mode {
        case .frontmost:
            postKey(forward ? SlideController.rightArrow : SlideController.leftArrow)
        case .keynote:
            runAppleScript(forward
                           ? "tell application \"Keynote\" to show next"
                           : "tell application \"Keynote\" to show previous",
                           appName: "Keynote")
        case .powerpoint:
            runAppleScript(forward
                           ? "tell application \"Microsoft PowerPoint\" to go to next slide slide show view of slide show window 1"
                           : "tell application \"Microsoft PowerPoint\" to go to previous slide slide show view of slide show window 1",
                           appName: "PowerPoint")
        }
    }

    // MARK: - Arrow keys

    /// Whether macOS lets this app post key events. With `prompt`, macOS shows its own dialog
    /// that opens System Settings > Privacy & Security > Accessibility.
    @discardableResult
    func checkAccessibility(prompt: Bool) -> Bool {
        if AXIsProcessTrusted() { return true }
        if prompt {
            let options = ["AXTrustedCheckOptionPrompt": true] as CFDictionary
            _ = AXIsProcessTrustedWithOptions(options)
        }
        return false
    }

    static let accessibilityHint = "Arrow keys need Accessibility: System Settings > Privacy & Security > Accessibility, turn on MurshidCue (remove and re-add it after an update)."

    private func postKey(_ code: CGKeyCode) {
        guard checkAccessibility(prompt: false) else {
            checkAccessibility(prompt: true)
            onProblem?(SlideController.accessibilityHint)
            return
        }
        let source = CGEventSource(stateID: .hidSystemState)
        for isDown in [true, false] {
            guard let event = CGEvent(keyboardEventSource: source, virtualKey: code, keyDown: isDown) else { continue }
            event.setIntegerValueField(.eventSourceUserData, value: ownEventMarker)
            event.post(tap: .cghidEventTap)
        }
        ownPresses.append((code: UInt16(code), at: Date()))
        trimOwnPresses()
    }

    /// True if a key press seen by the clicker monitor came from this app.
    func isOwnKey(code: UInt16, marker: Int64) -> Bool {
        trimOwnPresses()
        let index = ownPresses.firstIndex(where: { $0.code == code })
        if marker == ownEventMarker {
            if let index { ownPresses.remove(at: index) }
            return true
        }
        if let index {
            ownPresses.remove(at: index)
            return true
        }
        return false
    }

    private func trimOwnPresses() {
        let cutoff = Date().addingTimeInterval(-1.0)
        ownPresses.removeAll(where: { $0.at < cutoff })
    }

    // MARK: - AppleScript

    private func runAppleScript(_ source: String, appName: String) {
        SlideController.execute(source: source, appName: appName) { message in
            Task { @MainActor in self.onProblem?(message) }
        }
    }

    nonisolated private static func execute(source: String, appName: String,
                                            onError: @escaping @Sendable (String) -> Void) {
        appleScriptQueue.async {
            guard let script = NSAppleScript(source: source) else {
                onError("Could not build the AppleScript for \(appName).")
                return
            }
            var info: NSDictionary?
            _ = script.executeAndReturnError(&info)
            guard let info else { return }
            let number = (info[NSAppleScript.errorNumber] as? NSNumber)?.intValue ?? 0
            let text = (info[NSAppleScript.errorMessage] as? String) ?? "unknown error"
            onError(SlideController.explain(number: number, text: text, appName: appName))
        }
    }

    nonisolated static func explain(number: Int, text: String, appName: String) -> String {
        switch number {
        case -1743:
            return "MurshidCue may not control \(appName). Turn it on in System Settings > Privacy & Security > Automation > MurshidCue."
        case -600, -609:
            return "\(appName) is not running. Open the deck in \(appName) and start the slideshow."
        case -1728, -1719:
            return "\(appName) has no slideshow playing. Start the slideshow first."
        default:
            return "\(appName) did not move: \(text) (\(number))."
        }
    }
}

/// Watches for the presenter's own next/previous keys (keyboard or clicker) in any app, so the
/// cue follower stays on the same slide as the deck. Needs Accessibility; without it macOS
/// delivers nothing and this does nothing.
@MainActor
final class ClickerMonitor {
    /// forward, key code, event marker
    var onPress: ((Bool, UInt16, Int64) -> Void)?
    private var token: Any?

    func start() {
        guard token == nil else { return }
        token = ClickerMonitor.install(owner: self)
    }

    func stop() {
        if let token { NSEvent.removeMonitor(token) }
        token = nil
    }

    nonisolated private static func install(owner: ClickerMonitor) -> Any? {
        return NSEvent.addGlobalMonitorForEvents(matching: .keyDown) { [weak owner] event in
            if event.isARepeat { return }
            let code = event.keyCode
            let marker = event.cgEvent?.getIntegerValueField(.eventSourceUserData) ?? 0
            guard let owner = owner else { return }
            Task { @MainActor in owner.received(code: code, marker: marker) }
        }
    }

    private func received(code: UInt16, marker: Int64) {
        let forward: Bool
        switch code {
        case 124, 125, 121: forward = true    // right arrow, down arrow, page down
        case 123, 126, 116: forward = false   // left arrow, up arrow, page up
        default: return
        }
        onPress?(forward, code, marker)
    }
}
