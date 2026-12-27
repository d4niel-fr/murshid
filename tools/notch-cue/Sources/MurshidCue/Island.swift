import CueCore
import SwiftUI

private let lime = Color(red: 0.855, green: 0.929, blue: 0.157)
private let lilac = Color(red: 0.80, green: 0.74, blue: 1.0)
private func colour(of who: String) -> Color { who.hasPrefix("Var") ? lilac : lime }

/// Square at the top, where it meets the screen edge, and rounded below.
struct NotchShape: Shape {
    func path(in r: CGRect) -> Path {
        let c: CGFloat = 22
        var p = Path()
        p.move(to: CGPoint(x: r.minX, y: r.minY))
        p.addLine(to: CGPoint(x: r.maxX, y: r.minY))
        p.addLine(to: CGPoint(x: r.maxX, y: r.maxY - c))
        p.addQuadCurve(to: CGPoint(x: r.maxX - c, y: r.maxY), control: CGPoint(x: r.maxX, y: r.maxY))
        p.addLine(to: CGPoint(x: r.minX + c, y: r.maxY))
        p.addQuadCurve(to: CGPoint(x: r.minX, y: r.maxY - c), control: CGPoint(x: r.minX, y: r.maxY))
        p.closeSubpath()
        return p
    }
}

struct Island: View {
    @ObservedObject var cue: Cue
    let notch: CGSize
    var openMenu: () -> Void = {}
    static let nextWidth: CGFloat = 126

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 0) {
                HStack(spacing: 7) {
                    Circle().fill(cue.listening ? lime : Color.gray)
                        .frame(width: 8, height: 8)
                        .scaleEffect(cue.listening ? 1 + CGFloat(min(cue.level * 8, 0.8)) : 1)
                    Text(status)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Color.clear.frame(width: notch.width)
                Text(place)
                    .monospacedDigit()
                    .frame(maxWidth: .infinity, alignment: .trailing)
            }
            .font(.system(size: 12, weight: .semibold))
            .frame(height: notch.height)

            Group {
                if cue.done { finished } else if let left = cue.left { timer(left) } else { script }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)

            HStack(spacing: 12) {
                Text(cue.message ?? (cue.heard.isEmpty ? "" : "Heard: \(cue.heard)"))
                    .font(.system(size: 11))
                    .foregroundColor(cue.message == nil ? .white.opacity(0.5) : lime)
                    .lineLimit(2)
                    .minimumScaleFactor(0.8)
                    .frame(maxWidth: .infinity, alignment: .leading)
                button(cue.listening ? "pause.fill" : "play.fill", cue.listening ? "Stop listening" : "Start listening") { cue.toggle() }
                button("chevron.left", "Previous part") { cue.step(-1) }
                nextButton
                button("ellipsis", "Menu", action: openMenu)
            }
            .frame(height: 34)
        }
        .foregroundColor(.white)
        .padding(.horizontal, 18)
        .padding(.bottom, 8)
        .background(NotchShape().fill(Color.black))
    }

    private var status: String {
        if cue.done { return "Done" }
        guard cue.listening else { return "Paused" }
        if cue.solo { return cue.left == nil ? "Your line" : "Timer" }
        return cue.hearsZoom ? "Mic + call" : "Mic only"
    }

    private var place: String {
        if cue.slides.isEmpty { return "" }
        if cue.solo { return "\(cue.done ? cue.slides.count : cue.slide + 1) / \(cue.slides.count)" }
        return "Slide \(cue.slides[cue.slide].number ?? cue.slide + 1)"
    }

    private var finished: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 10) {
                Image(systemName: "checkmark.circle.fill").foregroundColor(lime)
                Text("Done")
            }
            .font(.system(size: 36, weight: .bold))
            Text("That was the last line. Press play to start again from the top.")
                .font(.system(size: 13))
                .foregroundColor(.white.opacity(0.7))
        }
        .padding(.top, 14)
    }

    /// Counts down for the person who isn't there, with the next line to read underneath.
    private func timer(_ left: Double) -> some View {
        let line = cue.slides[cue.slide].lines[0]
        let full = max(0.1, readingTime(line.text))
        return VStack(alignment: .leading, spacing: 8) {
            name(line.who)
            HStack(spacing: 14) {
                Text(String(format: "%.1f", left))
                    .font(.system(size: 34, weight: .bold))
                    .monospacedDigit()
                    .foregroundColor(lilac)
                    .frame(width: 84, alignment: .leading)
                GeometryReader { area in
                    ZStack(alignment: .leading) {
                        Capsule().fill(Color.white.opacity(0.16))
                        Capsule().fill(lilac).frame(width: area.size.width * CGFloat(min(1, left / full)))
                    }
                }
                .frame(height: 8)
            }
            if let next = cue.nextToRead {
                Text("You're next: \(next.text)")
                    .font(.system(size: 14, weight: .medium))
                    .foregroundColor(.white.opacity(0.7))
                    .lineLimit(2)
            }
        }
        .padding(.top, 6)
    }

    @ViewBuilder private var script: some View {
        let turns = upcoming
        if let now = turns.first {
            VStack(alignment: .leading, spacing: 7) {
                HStack(spacing: 8) {
                    name(now.line.who)
                    if !now.line.note.isEmpty {
                        Text(now.line.note).font(.system(size: 12, weight: .semibold)).foregroundColor(.white.opacity(0.75)).lineLimit(1)
                    }
                }
                words(now.line, said: now.said)
                    .font(.system(size: 19, weight: .semibold))
                    .lineSpacing(2)
                    .minimumScaleFactor(0.7)
                    .fixedSize(horizontal: false, vertical: false)
                if turns.count > 1 {
                    (Text(turns[1].line.who.isEmpty ? "" : "\(turns[1].line.who): ").fontWeight(.semibold) + Text(after(turns[1].line)))
                        .font(.system(size: 12.5))
                        .foregroundColor(.white.opacity(0.45))
                        .lineLimit(1)
                }
            }
            .padding(.top, 6)
        } else {
            Text("Open the slides, then press play.")
                .font(.system(size: 17, weight: .semibold))
                .padding(.top, 10)
        }
    }

    private func after(_ line: Line) -> String {
        cue.timed.contains(line.who) ? String(format: "%.1f second timer", readingTime(line.text)) : line.text
    }

    private func name(_ who: String) -> some View {
        Text(who.isEmpty ? "Script" : who)
            .font(.system(size: 12, weight: .bold))
            .foregroundColor(colour(of: who))
    }

    private func words(_ line: Line, said: Int) -> Text {
        let ink = colour(of: line.who)
        let next = line.progress.firstIndex { $0 > said } ?? line.shown.count
        return line.shown.enumerated().reduce(Text("")) { text, item in
            let (i, word) = item
            let shade: Color = i < next ? .white.opacity(0.32) : i == next ? ink : .white
            return text + Text(i == 0 ? word : " " + word).foregroundColor(shade)
        }
    }

    /// The line being read, and whoever speaks after it.
    private var upcoming: [(line: Line, said: Int)] {
        guard cue.slides.indices.contains(cue.slide) else { return [] }
        var before = 0
        var out: [(line: Line, said: Int)] = []
        for line in cue.slides[cue.slide].lines {
            let said = max(0, min(line.length, cue.spoken - before))
            before += line.length
            if said < line.length || line == cue.slides[cue.slide].lines.last { out.append((line, said)) }
        }
        for slide in cue.slides.dropFirst(cue.slide + 1) where out.count < 2 { out += slide.lines.map { ($0, 0) } }
        return Array(out.prefix(2))
    }

    /// Says whose part comes next, and goes there without waiting to hear anything.
    private var nextButton: some View {
        let who = cue.next
        let last = cue.solo && !cue.done && who == nil
        var label = cue.done ? "Done" : last ? "Finish" : "Last part"
        if let who { label = who.isEmpty ? "Next" : "Next: \(who)" }
        return Button { cue.step(1) } label: {
            HStack(spacing: 6) {
                Text(label)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                if who != nil { Image(systemName: "chevron.right") }
            }
            .font(.system(size: 12, weight: .bold))
            .foregroundColor(who != nil ? .black : .white.opacity(last ? 1 : 0.5))
            .padding(.horizontal, 8)
            .frame(width: Self.nextWidth, height: 26)
            .background(who.map { colour(of: $0) } ?? Color.white.opacity(0.14), in: RoundedRectangle(cornerRadius: 8))
        }
        .buttonStyle(.plain)
        .disabled(who == nil && !last)
        .help("Go to the next part")
    }

    private func button(_ symbol: String, _ label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 12, weight: .bold))
                .frame(width: 30, height: 26)
                .background(Color.white.opacity(0.14), in: RoundedRectangle(cornerRadius: 8))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .help(label)
    }
}
