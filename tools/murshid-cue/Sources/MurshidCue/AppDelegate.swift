import AppKit
import CueCore
import UniformTypeIdentifiers

/// Menu bar item, notch panel and settings. The app has no Dock icon and no main window.
@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate {
    private var controller: CueController?
    private var panel: NotchPanelController?
    private var statusItem: NSStatusItem?

    /// Created from main.swift before the app runs; everything else is built at launch.
    nonisolated override init() {
        super.init()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let loaded = ScriptLoader.loadAtLaunch()
        let controller = CueController(script: loaded.script, scriptName: loaded.name)
        self.controller = controller

        let panel = NotchPanelController(model: controller.model)
        self.panel = panel
        panel.setVisible(Settings.showPanel)

        let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        item.button?.title = "Cue"
        item.button?.toolTip = "MurshidCue"
        let menu = NSMenu()
        menu.delegate = self
        menu.autoenablesItems = false
        item.menu = menu
        statusItem = item

        controller.onStateChange = { [weak self] in self?.updateStatusTitle() }
        updateStatusTitle()
    }

    func applicationWillTerminate(_ notification: Notification) {
        controller?.stopListening()
    }

    private func updateStatusTitle() {
        guard let controller, let button = statusItem?.button else { return }
        let model = controller.model
        button.title = controller.isListening ? "Cue ● \(model.slideNumber)/\(model.slideCount)" : "Cue"
    }

    // MARK: - Menu

    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        guard let controller else { return }

        addItem(menu, controller.isListening ? "Stop listening" : "Start listening", #selector(toggleListening))
        menu.addItem(.separator())
        addItem(menu, "Previous slide", #selector(previousSlide))
        addItem(menu, "Next slide", #selector(nextSlide))
        addItem(menu, "Reset to slide 1", #selector(resetSlides))
        menu.addItem(.separator())

        addItem(menu, "Load script JSON…", #selector(loadScript))
        if Settings.scriptPath != nil {
            addItem(menu, "Use the built-in script", #selector(useBuiltInScript))
        }
        addLabel(menu, "Script: \(controller.scriptName), \(controller.script.slides.count) slides")
        menu.addItem(.separator())

        addLabel(menu, "Engine")
        for kind in EngineKind.allCases {
            let item = addItem(menu, kind.title, #selector(selectEngine(_:)))
            item.representedObject = kind.rawValue
            item.state = Settings.engine == kind ? .on : .off
            item.indentationLevel = 1
        }
        addItem(menu, Settings.openAIKey == nil ? "Set OpenAI API key…" : "Change OpenAI API key…", #selector(setAPIKey))
        menu.addItem(.separator())

        addLabel(menu, "Send to")
        for mode in SendMode.allCases {
            let item = addItem(menu, mode.title, #selector(selectSendMode(_:)))
            item.representedObject = mode.rawValue
            item.state = Settings.sendMode == mode ? .on : .off
            item.indentationLevel = 1
        }
        menu.addItem(.separator())

        addItem(menu, "Auto-advance", #selector(toggleAutoAdvance)).state = Settings.autoAdvance ? .on : .off
        addItem(menu, "Follow my arrow keys and clicker", #selector(toggleFollowKeys)).state = Settings.followKeys ? .on : .off
        addItem(menu, "Play a sound on advance", #selector(togglePlaySound)).state = Settings.playSound ? .on : .off
        addItem(menu, "Show notch panel", #selector(togglePanel)).state = Settings.showPanel ? .on : .off
        menu.addItem(.separator())
        addItem(menu, "Quit MurshidCue", #selector(quit), key: "q")
    }

    @discardableResult
    private func addItem(_ menu: NSMenu, _ title: String, _ action: Selector, key: String = "") -> NSMenuItem {
        let item = NSMenuItem(title: title, action: action, keyEquivalent: key)
        item.target = self
        item.isEnabled = true
        menu.addItem(item)
        return item
    }

    private func addLabel(_ menu: NSMenu, _ title: String) {
        let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
        item.isEnabled = false
        menu.addItem(item)
    }

    // MARK: - Actions

    @objc private func toggleListening() {
        controller?.toggleListening()
    }

    // Slide moves wait a moment so the menu has closed before a key is sent to the presentation.
    @objc private func previousSlide() {
        Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 200_000_000)
            self?.controller?.manualPrevious()
        }
    }

    @objc private func nextSlide() {
        Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 200_000_000)
            self?.controller?.manualNext()
        }
    }

    @objc private func resetSlides() {
        controller?.resetToFirstSlide()
    }

    @objc private func selectEngine(_ sender: NSMenuItem) {
        guard let raw = sender.representedObject as? String, let kind = EngineKind(rawValue: raw) else { return }
        controller?.setEngine(kind)
        if kind == .openai && Settings.openAIKey == nil {
            setAPIKey()
        }
    }

    @objc private func selectSendMode(_ sender: NSMenuItem) {
        guard let raw = sender.representedObject as? String, let mode = SendMode(rawValue: raw) else { return }
        controller?.setSendMode(mode)
    }

    @objc private func toggleAutoAdvance() {
        controller?.setAutoAdvance(!Settings.autoAdvance)
    }

    @objc private func toggleFollowKeys() {
        controller?.setFollowKeys(!Settings.followKeys)
    }

    @objc private func togglePlaySound() {
        controller?.setPlaySound(!Settings.playSound)
    }

    @objc private func togglePanel() {
        Settings.showPanel = !Settings.showPanel
        panel?.setVisible(Settings.showPanel)
    }

    @objc private func setAPIKey() {
        NSApp.activate(ignoringOtherApps: true)
        let alert = NSAlert()
        alert.messageText = "OpenAI API key"
        alert.informativeText = "Used only by the OpenAI engine. It is kept in this Mac's settings for MurshidCue (UserDefaults, not the Keychain). Leave the field empty and press Save to remove it."
        let field = NSSecureTextField(frame: NSRect(x: 0, y: 0, width: 320, height: 24))
        field.placeholderString = "sk-..."
        alert.accessoryView = field
        alert.addButton(withTitle: "Save")
        alert.addButton(withTitle: "Cancel")
        alert.window.initialFirstResponder = field
        guard alert.runModal() == .alertFirstButtonReturn else { return }
        Settings.storedOpenAIKey = field.stringValue
        controller?.keyChanged()
    }

    @objc private func loadScript() {
        NSApp.activate(ignoringOtherApps: true)
        let open = NSOpenPanel()
        open.title = "Choose a pitch script (JSON)"
        open.allowedContentTypes = [UTType.json]
        open.allowsMultipleSelection = false
        open.canChooseDirectories = false
        open.canChooseFiles = true
        guard open.runModal() == .OK, let url = open.url else { return }
        do {
            let script = try ScriptLoader.load(path: url.path)
            Settings.scriptPath = url.path
            controller?.load(script: script, name: url.lastPathComponent)
        } catch {
            let alert = NSAlert()
            alert.messageText = "Could not load \(url.lastPathComponent)"
            alert.informativeText = ScriptLoader.describe(error)
            alert.runModal()
        }
    }

    @objc private func useBuiltInScript() {
        Settings.scriptPath = nil
        controller?.load(script: ScriptLoader.builtIn(), name: "built-in script")
    }

    @objc private func quit() {
        NSApp.terminate(nil)
    }
}
