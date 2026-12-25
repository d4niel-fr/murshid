// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "MurshidCue",
    platforms: [.macOS(.v13)],
    products: [
        .executable(name: "MurshidCue", targets: ["MurshidCue"]),
        .library(name: "CueCore", targets: ["CueCore"]),
    ],
    targets: [
        // Pure Swift: script model + speech-to-cue matching. No Apple-only frameworks, so it is unit tested.
        .target(name: "CueCore"),
        .executableTarget(name: "MurshidCue", dependencies: ["CueCore"]),
        .testTarget(name: "CueCoreTests", dependencies: ["CueCore"]),
    ]
)
