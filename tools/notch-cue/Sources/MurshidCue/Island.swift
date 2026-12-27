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
                    Text(cue.listening ? (cue.hearsZoom ? "Mic + call" : "Mic only") : "Paused")
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Color.clear.frame(width: notch.width)
                Text(cue.slides.isEmpty ? "" : "Slide \(cue.slides[cue.slide].number ?? cue.slide + 1)")
                    .monospacedDigit()
                    .frame(maxWidth: .infinity, alignment: .trailing)
            }
            .font(.system(size: 12, weight: .semibold))
            .frame(height: notch.height)

            script.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)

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
                    (Text(turns[1].line.who.isEmpty ? "" : "\(turns[1].line.who): ").fontWeight(.semibold) + Text(turns[1].line.text))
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
        return Button { cue.step(1) } label: {
            HStack(spacing: 6) {
                Text(who.map { $0.isEmpty ? "Next" : "Next: \($0)" } ?? "Last part")
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                if who != nil { Image(systemName: "chevron.right") }
            }
            .font(.system(size: 12, weight: .bold))
            .foregroundColor(who == nil ? .white.opacity(0.5) : .black)
            .padding(.horizontal, 8)
            .frame(width: Self.nextWidth, height: 26)
            .background(who.map { colour(of: $0) } ?? Color.white.opacity(0.14), in: RoundedRectangle(cornerRadius: 8))
        }
        .buttonStyle(.plain)
        .disabled(who == nil)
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
