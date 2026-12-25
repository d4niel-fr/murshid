import AppKit

// Accessory app: no Dock icon, no main menu, only the menu bar item and the notch panel.
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let appDelegate = AppDelegate()
app.delegate = appDelegate
app.run()
