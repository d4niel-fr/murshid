import SwiftUI

/// Everything the notch panel shows. Written only on the main actor by CueController and
/// NotchPanelController.
@MainActor
final class CueModel: ObservableObject {
    @Published var slideNumber = 1
    @Published var slideCount = 1
    @Published var headline = ""
    @Published var cue = ""
    @Published var heard = ""
    @Published var listening = false
    @Published var autoAdvance = true
    @Published var cueHeard = false
    @Published var engineLabel = ""
    @Published var modeLabel = ""
    @Published var reason = ""
    @Published var info = "Press Start, then start the slideshow."
    @Published var problem = ""
    @Published var level: Double = 0
    @Published var expanded = false

    // Layout, set by NotchPanelController from the screen's notch.
    @Published var hasNotch = false
    @Published var notchWidth: CGFloat = 0
    @Published var barHeight: CGFloat = 30
    @Published var sideWidth: CGFloat = 0

    var onPrevious: () -> Void = {}
    var onNext: () -> Void = {}
    var onToggleListening: () -> Void = {}
}

struct NotchView: View {
    @ObservedObject var model: CueModel

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            topBar
                .frame(height: model.barHeight)
            if model.expanded {
                details
                    .padding(.horizontal, 14)
                    .padding(.top, 4)
                    .padding(.bottom, 10)
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(
            BottomRoundedRectangle(radius: model.expanded ? 16 : model.barHeight / 2)
                .fill(Color.black)
        )
        .foregroundColor(.white)
    }

    private var dotColor: Color {
        model.listening ? Color.red : Color(white: 0.45)
    }

    private var counter: some View {
        HStack(spacing: 6) {
            Circle()
                .fill(dotColor)
                .frame(width: 8, height: 8)
            Text("\(model.slideNumber)/\(model.slideCount)")
                .font(.system(size: 12, weight: .semibold, design: .monospaced))
            if model.cueHeard {
                Text("NEXT")
                    .font(.system(size: 10, weight: .bold))
                    .foregroundColor(.yellow)
            }
        }
    }

    private var cueText: some View {
        Text(model.cue)
            .font(.system(size: 12))
            .lineLimit(1)
            .truncationMode(.tail)
            .foregroundColor(model.cueHeard ? .yellow : Color(white: 0.85))
    }

    /// Collapsed content. With a notch: counter left of it, cue right of it, nothing under it.
    private var topBar: some View {
        HStack(spacing: 0) {
            if model.hasNotch {
                counter
                    .padding(.leading, 14)
                    .frame(width: model.sideWidth, alignment: .leading)
                Color.clear
                    .frame(width: model.notchWidth, height: 1)
                cueText
                    .padding(.trailing, 14)
                    .frame(maxWidth: .infinity, alignment: .trailing)
            } else {
                counter
                    .padding(.leading, 14)
                Color.clear
                    .frame(width: 10, height: 1)
                cueText
                    .padding(.trailing, 14)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    private var statusLine: String {
        var parts: [String] = [model.engineLabel, model.modeLabel]
        if !model.autoAdvance { parts.append("auto off") }
        if !model.reason.isEmpty { parts.append("last: \(model.reason)") }
        return parts.filter { !$0.isEmpty }.joined(separator: " · ")
    }

    private var details: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text("Slide \(model.slideNumber) of \(model.slideCount): \(model.headline)")
                .font(.system(size: 13, weight: .semibold))
                .lineLimit(1)
            HStack(spacing: 4) {
                Text("Listen for:")
                    .foregroundColor(Color(white: 0.6))
                Text(model.cue)
                    .fontWeight(.semibold)
                    .foregroundColor(model.cueHeard ? .yellow : .white)
                    .lineLimit(1)
            }
            .font(.system(size: 12))
            HStack(spacing: 4) {
                Text("Heard:")
                    .foregroundColor(Color(white: 0.6))
                Text(model.heard.isEmpty ? "..." : model.heard)
                    .lineLimit(1)
                    .truncationMode(.head)
            }
            .font(.system(size: 12))
            messageLine
            HStack(spacing: 8) {
                PillButton(title: "◀") { model.onPrevious() }
                PillButton(title: "▶") { model.onNext() }
                PillButton(title: model.listening ? "Stop" : "Start") { model.onToggleListening() }
                LevelBar(level: model.level)
                    .frame(width: 50, height: 6)
                Spacer(minLength: 4)
                Text(statusLine)
                    .font(.system(size: 10))
                    .foregroundColor(Color(white: 0.55))
                    .lineLimit(1)
            }
        }
    }

    @ViewBuilder
    private var messageLine: some View {
        if !model.problem.isEmpty {
            Text(model.problem)
                .font(.system(size: 11))
                .foregroundColor(.orange)
                .lineLimit(2)
        } else {
            Text(model.info)
                .font(.system(size: 11))
                .foregroundColor(Color(white: 0.6))
                .lineLimit(1)
        }
    }
}

struct PillButton: View {
    let title: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 12, weight: .semibold))
                .padding(.horizontal, 10)
                .padding(.vertical, 3)
                .background(Color.white.opacity(0.16))
                .clipShape(Capsule())
        }
        .buttonStyle(.plain)
        .foregroundColor(.white)
    }
}

struct LevelBar: View {
    let level: Double

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(Color.white.opacity(0.15))
                Capsule()
                    .fill(Color.green)
                    .frame(width: geo.size.width * CGFloat(min(max(level, 0), 1)))
            }
        }
    }
}

/// Square top corners (flush with the top of the screen), rounded bottom corners.
struct BottomRoundedRectangle: Shape {
    var radius: CGFloat

    func path(in rect: CGRect) -> Path {
        let r = max(0, min(radius, rect.height / 2, rect.width / 2))
        var p = Path()
        p.move(to: CGPoint(x: rect.minX, y: rect.minY))
        p.addLine(to: CGPoint(x: rect.maxX, y: rect.minY))
        p.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY - r))
        p.addQuadCurve(to: CGPoint(x: rect.maxX - r, y: rect.maxY),
                       control: CGPoint(x: rect.maxX, y: rect.maxY))
        p.addLine(to: CGPoint(x: rect.minX + r, y: rect.maxY))
        p.addQuadCurve(to: CGPoint(x: rect.minX, y: rect.maxY - r),
                       control: CGPoint(x: rect.minX, y: rect.maxY))
        p.closeSubpath()
        return p
    }
}
