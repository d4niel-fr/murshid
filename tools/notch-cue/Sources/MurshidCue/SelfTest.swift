import AppKit
import CueCore
import SwiftUI

/// Command-line checks used by the build, because a build machine has no one to talk to it.
///   --listen audio.wav script.txt log.txt   run a recording through the recogniser and log each cue
///   --slides log.txt                        read and move the open presentation
///   --picture script.txt out.png            draw the island
///   --watch log.txt                         run as normal and log each move, for a script that clicks the buttons
///   --builtin log.txt                       say how many slides the packed script has
@MainActor
enum SelfTest {
    static func run(_ cue: Cue) -> Bool {
        let a = CommandLine.arguments
        if let i = a.firstIndex(of: "--listen"), a.count > i + 3 { listen(cue, a[i + 1], a[i + 2], Log(a[i + 3])); return true }
        if let i = a.firstIndex(of: "--slides"), a.count > i + 1 { slides(cue, Log(a[i + 1])); return true }
        if let i = a.firstIndex(of: "--watch"), a.count > i + 1 { watch(cue, Log(a[i + 1])) }
        if let i = a.firstIndex(of: "--builtin"), a.count > i + 1 {
            Log(a[i + 1])("built in: \(Cue.builtIn.count) slides, used \(cue.useBuiltIn())")
            exit(0)
        }
        if let i = a.firstIndex(of: "--picture"), a.count > i + 2 { picture(cue, a[i + 1], a[i + 2]); return true }
        return false
    }

    @MainActor
    final class Log {
        private let path: String
        private let began = Date()
        private var text = ""
        init(_ path: String) { self.path = path }
        func callAsFunction(_ line: String) {
            text += String(format: "%6.2f  ", Date().timeIntervalSince(began)) + line + "\n"
            try? text.write(toFile: path, atomically: true, encoding: .utf8)
        }
    }

    private static func listen(_ cue: Cue, _ audio: String, _ script: String, _ log: Log) {
        cue.load(file: URL(fileURLWithPath: script))
        cue.onMove = { log("slide \($0 + 1)") }
        var last = "", said = "", step = ""
        let timer = Timer.scheduledTimer(withTimeInterval: 0.2, repeats: true) { _ in
            MainActor.assumeIsolated {
                if let m = cue.message, m != said { said = m; log("message: \(m)") }
                if cue.heard != last { last = cue.heard; log("heard: \(last)") }
                let turn = cue.done ? "done" : cue.left == nil ? "line \(cue.slide + 1)" : "timer on line \(cue.slide + 1)"
                if cue.solo, turn != step { step = turn; log(turn) }
            }
        }
        do {
            try cue.rehearse(file: URL(fileURLWithPath: audio)) {
                timer.invalidate()
                log("done on slide \(cue.slide + 1) of \(cue.slides.count)")
                exit((cue.solo ? cue.done : cue.slide + 1 == cue.slides.count) ? 0 : 1)
            }
        } catch {
            log("failed: \(error)")
            exit(2)
        }
    }

    private static func slides(_ cue: Cue, _ log: Log) {
        Task {
            log("state \(String(describing: cue.deck.state())) problem \(cue.deck.problem ?? "none")")
            log("notes \(cue.deck.notes() ?? [])")
            log("loaded \(cue.loadFromDeck()) \(cue.message ?? "")")
            log("built in: \(Cue.builtIn.count) slides, used \(cue.useBuiltIn()), on slide \(cue.slide + 1), \(cue.message ?? "ready")")
            let numbers = Cue.builtIn.enumerated().map { $1.number ?? $0 + 1 }
            for target in numbers.dropFirst() + [2] {
                cue.deck.go(to: target)
                for _ in 0..<40 where cue.deck.state()?.slide != target { try? await Task.sleep(nanoseconds: 100_000_000) }
                log("asked for \(target), now \(cue.deck.state()?.slide ?? -1), problem \(cue.deck.problem ?? "none")")
            }
            exit(cue.deck.state()?.slide == 2 ? 0 : 1)
        }
    }

    private static func watch(_ cue: Cue, _ log: Log) {
        guard let screen = NSScreen.main else { return }
        let place = AppDelegate.island(on: screen).frame
        let x = place.maxX - 18 - 30 - 12 - Island.nextWidth / 2, y = Int(screen.frame.maxY - place.minY) - 25
        log("next at \(Int(x)) \(y)")
        let back: CGFloat = x - Island.nextWidth / 2 - 27
        let play: CGFloat = back - 42
        log("play at \(Int(play)) \(y)")
        log("back at \(Int(back)) \(y)")
        var last = "", show = "", ticks = 0
        func check() {
            if ticks % 3 == 0 {
                if let state = cue.deck.state() { show = state.playing ? "show on \(state.slide)" : "no show" } else { show = "no slides" }
            }
            ticks += 1
            var number = 0
            if cue.slides.indices.contains(cue.slide) { number = cue.slides[cue.slide].number ?? cue.slide + 1 }
            var parts: [String] = ["slide \(number) word \(cue.spoken) next \(cue.next ?? "nobody")", show]
            if cue.listening { parts.append(cue.hearsZoom ? "mic and call" : "mic") }
            if cue.solo { parts.append(cue.done ? "done" : cue.left == nil ? "read" : "timer") }
            if let message = cue.message { parts.append(message) }
            let now = parts.joined(separator: " | ")
            if now != last { last = now; log(now) }
        }
        Timer.scheduledTimer(withTimeInterval: 0.2, repeats: true) { _ in
            MainActor.assumeIsolated { check() }
        }
    }

    private static func picture(_ cue: Cue, _ script: String, _ out: String) {
        cue.load(file: URL(fileURLWithPath: script))
        let notch = CGSize(width: 185, height: 32), size = CGSize(width: 620, height: 222)
        let view = NSHostingView(rootView: Island(cue: cue, notch: notch))
        view.frame = NSRect(origin: .zero, size: size)
        let window = NSWindow(contentRect: view.frame, styleMask: .borderless, backing: .buffered, defer: false)
        window.contentView = view
        cue.preview(hearing: "hello I'm Sam and I bake bread every Saturday")
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
            draw(view, out)
            cue.step(1)
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
                draw(view, out.replacingOccurrences(of: ".png", with: "-next.png"))
                guard cue.solo else { exit(0) }
                for _ in cue.slides { cue.step(1) }
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
                    draw(view, out.replacingOccurrences(of: ".png", with: "-done.png"))
                    exit(0)
                }
            }
        }
    }

    private static func draw(_ view: NSView, _ out: String) {
        guard let image = view.bitmapImageRepForCachingDisplay(in: view.bounds) else { exit(1) }
        view.cacheDisplay(in: view.bounds, to: image)
        try? image.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: out))
    }
}
