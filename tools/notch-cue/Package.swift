// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "MurshidCue",
    platforms: [.macOS(.v13)],
    targets: [
        .target(name: "CueCore"),
        .executableTarget(name: "MurshidCue", dependencies: ["CueCore"]),
        .testTarget(name: "CueCoreTests", dependencies: ["CueCore"]),
    ]
)
