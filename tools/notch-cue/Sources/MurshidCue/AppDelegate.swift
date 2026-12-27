import AppKit
import SwiftUI
import UniformTypeIdentifiers

/// Sits over the notch without ever taking the keyboard away from the slides.
final class NotchPanel: NSPanel {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

final class ClickThroughHost<Content: View>: NSHostingView<Content> {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
}

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
    let cue = Cue()
    private var panel: NotchPanel?

    func applicationDidFinishLaunching(_ notification: Notification) {
        if SelfTest.run(cue) { return }
        show()
        cue.watch()
        if !cue.useBuiltIn() { cue.loadFromDeck() }
        NotificationCenter.default.addObserver(forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.show() }
        }
    }

    static func island(on screen: NSScreen) -> (frame: NSRect, notch: CGSize) {
        var notch = CGSize(width: 170, height: max(28, screen.frame.maxY - screen.visibleFrame.maxY))
        if screen.safeAreaInsets.top > 0, let left = screen.auxiliaryTopLeftArea, let right = screen.auxiliaryTopRightArea {
            notch = CGSize(width: screen.frame.width - left.width - right.width, height: screen.safeAreaInsets.top)
        }
        let size = CGSize(width: max(notch.width + 420, 620), height: notch.height + 190)
        return (NSRect(x: screen.frame.midX - size.width / 2, y: screen.frame.maxY - size.height, width: size.width, height: size.height), notch)
    }

    private func show() {
        guard let screen = NSScreen.screens.first(where: { $0.safeAreaInsets.top > 0 }) ?? NSScreen.main else { return }
        let place = Self.island(on: screen)
        let panel = self.panel ?? NotchPanel(contentRect: place.frame, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        panel.contentView = ClickThroughHost(rootView: Island(cue: cue, notch: place.notch) { [weak self] in self?.menu() })
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.isFloatingPanel = true
        panel.hidesOnDeactivate = false
        panel.level = NSWindow.Level(rawValue: Int(CGShieldingWindowLevel()) + 1)
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
        panel.sharingType = .none
        panel.setFrame(place.frame, display: true)
        panel.orderFrontRegardless()
        self.panel = panel
    }

    private func menu() {
        let menu = NSMenu()
        func add(_ title: String, _ action: Selector, on: Bool = false) {
            let item = NSMenuItem(title: title, action: action, keyEquivalent: "")
            item.target = self
            item.state = on ? .on : .off
            menu.addItem(item)
        }
        if !Cue.builtIn.isEmpty { add("Use the built-in script", #selector(builtIn)) }
        if !cue.solo { add("Read script from the slides", #selector(reload)) }
        add("Open script file\u{2026}", #selector(open))
        if !cue.solo { add("Listen to the call too", #selector(zoom), on: cue.wantsZoom) }
        menu.addItem(.separator())
        add("Quit Murshid Cue", #selector(quit))
        menu.popUp(positioning: nil, at: NSEvent.mouseLocation, in: nil)
    }

    @objc private func builtIn() { cue.useBuiltIn() }
    @objc private func reload() { cue.loadFromDeck() }
    @objc private func quit() { NSApp.terminate(nil) }

    @objc private func zoom() {
        cue.wantsZoom.toggle()
        if cue.listening { cue.stop(); cue.toggle() }
    }

    @objc private func open() {
        NSApp.activate(ignoringOtherApps: true)
        let picker = NSOpenPanel()
        picker.allowedContentTypes = [.plainText]
        picker.level = NSWindow.Level(rawValue: Int(CGShieldingWindowLevel()) + 2)
        if picker.runModal() == .OK, let url = picker.url { cue.load(file: url) }
    }
}
