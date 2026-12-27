import AppKit

MainActor.assumeIsolated {
    let app = NSApplication.shared
    let delegate = AppDelegate()
    app.delegate = delegate
    app.setActivationPolicy(.accessory)
    // `run` never returns, so the delegate stays alive for as long as the app does.
    withExtendedLifetime(delegate) { app.run() }
}
