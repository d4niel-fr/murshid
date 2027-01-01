import AppKit
import SwiftUI

/// Borderless panel that never takes keyboard focus, so the presentation keeps it.
final class NotchPanel: NSPanel {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

/// Content view of the panel: reports the mouse entering and leaving (works while the app is
/// in the background).
final class HoverTrackingView: NSView {
    var onHover: ((Bool) -> Void)?
    private var trackingArea: NSTrackingArea?

    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        if let trackingArea { removeTrackingArea(trackingArea) }
        let area = NSTrackingArea(rect: bounds,
                                  options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect],
                                  owner: self, userInfo: nil)
        addTrackingArea(area)
        trackingArea = area
    }

    override func mouseEntered(with event: NSEvent) { onHover?(true) }
    override func mouseExited(with event: NSEvent) { onHover?(false) }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
}

/// SwiftUI host that takes the first click, so the buttons work while Keynote is the active app.
final class FirstClickHostingView<Content: View>: NSHostingView<Content> {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
}

/// Places the panel at the top centre of the screen with the notch (or the main screen), and
/// grows it on hover.
@MainActor
final class NotchPanelController {
    private let model: CueModel
    private let panel: NotchPanel
    private let container: HoverTrackingView
    private var hovering = false
    private var screenObserver: NSObjectProtocol?

    init(model: CueModel) {
        self.model = model
        let start = NSRect(x: 0, y: 0, width: 340, height: 30)
        panel = NotchPanel(contentRect: start,
                           styleMask: [.borderless, .nonactivatingPanel],
                           backing: .buffered,
                           defer: false)
        container = HoverTrackingView(frame: start)

        let host = FirstClickHostingView(rootView: NotchView(model: model))
        host.frame = container.bounds
        host.autoresizingMask = [.width, .height]
        container.addSubview(host)

        panel.contentView = container
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
        panel.hidesOnDeactivate = false
        panel.ignoresMouseEvents = false
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.isMovable = false
        panel.becomesKeyOnlyIfNeeded = true
        panel.isReleasedWhenClosed = false
        panel.level = .statusBar   // set last: some panel settings reset the level

        container.onHover = { [weak self] inside in
            self?.setHover(inside)
        }
        screenObserver = NotificationCenter.default.addObserver(
            forName: NSApplication.didChangeScreenParametersNotification,
            object: nil,
            queue: .main,
            using: NotchPanelController.makeScreenHandler(owner: self))
    }

    func show() {
        layout()
        panel.orderFrontRegardless()
    }

    func setVisible(_ visible: Bool) {
        if visible {
            show()
        } else {
            panel.orderOut(nil)
        }
    }

    nonisolated private static func makeScreenHandler(owner: NotchPanelController) -> @Sendable (Notification) -> Void {
        return { [weak owner] _ in
            guard let owner = owner else { return }
            Task { @MainActor in owner.layout() }
        }
    }

    /// The built-in screen with a notch if there is one, else the main screen.
    private static func targetScreen() -> NSScreen? {
        NSScreen.screens.first(where: { $0.safeAreaInsets.top > 0 }) ?? NSScreen.main ?? NSScreen.screens.first
    }

    func layout() {
        guard let screen = Self.targetScreen() else { return }
        let frame = screen.frame
        let topInset = screen.safeAreaInsets.top
        var notchWidth: CGFloat = 0
        if topInset > 0, let left = screen.auxiliaryTopLeftArea, let right = screen.auxiliaryTopRightArea {
            notchWidth = max(0, frame.width - left.width - right.width)
        }
        let hasNotch = notchWidth > 0
        let barHeight: CGFloat = hasNotch ? max(topInset, 24) : 30
        // Beside the notch the bar covers part of the menu bar; 130 pt a side keeps that small.
        let collapsedWidth: CGFloat = hasNotch ? notchWidth + 2 * 130 : 340
        let width = model.expanded ? max(520, collapsedWidth) : collapsedWidth
        let height = model.expanded ? barHeight + 134 : barHeight

        model.hasNotch = hasNotch
        model.notchWidth = notchWidth
        model.barHeight = barHeight
        model.sideWidth = hasNotch ? (width - notchWidth) / 2 : 0

        let rect = NSRect(x: (frame.midX - width / 2).rounded(),
                          y: frame.maxY - height,
                          width: width,
                          height: height)
        panel.setFrame(rect, display: true)
    }

    private func setHover(_ inside: Bool) {
        hovering = inside
        if inside {
            if !model.expanded {
                model.expanded = true
                layout()
            }
            return
        }
        // Collapse a moment later, so a resize under the pointer doesn't flicker.
        Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 350_000_000)
            guard let self else { return }
            guard !self.hovering, self.model.expanded else { return }
            self.model.expanded = false
            self.layout()
        }
    }
}
