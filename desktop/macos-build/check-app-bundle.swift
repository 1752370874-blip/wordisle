import AppKit
import UniformTypeIdentifiers

let url = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let values = try url.resourceValues(forKeys: [.contentTypeKey, .isPackageKey])
guard values.isPackage == true,
      values.contentType?.conforms(to: .applicationBundle) == true,
      let bundle = Bundle(url: url),
      bundle.object(forInfoDictionaryKey: "CFBundlePackageType") as? String == "APPL",
      let executable = bundle.executableURL,
      FileManager.default.isExecutableFile(atPath: executable.path) else {
    fputs("macOS did not recognize a complete application bundle: \(url.path)\n", stderr)
    exit(1)
}
print("macOS recognized \(url.lastPathComponent) as \(values.contentType!.identifier)")

if CommandLine.arguments.count == 4 {
    let config = NSWorkspace.OpenConfiguration()
    config.activates = false
    config.createsNewApplicationInstance = true
    config.environment = ["WORD_ISLE_TEST_DATA": CommandLine.arguments[2],
                          "TMPDIR": CommandLine.arguments[3]]
    NSWorkspace.shared.openApplication(at: url, configuration: config) { app, error in
        if let app = app {
            print(app.processIdentifier)
            exit(0)
        }
        fputs("LaunchServices refused to open the app: \(String(describing: error))\n", stderr)
        exit(1)
    }
    RunLoop.main.run(until: Date().addingTimeInterval(20))
    fputs("LaunchServices did not return a result.\n", stderr)
    exit(1)
}
