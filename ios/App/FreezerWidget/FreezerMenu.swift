import Foundation

// The host and extension exchange only public scoop names and millisecond dates.
struct FreezerMenu: Codable, Equatable {
    let names: [String]
    let updated: Double?
    let checked: Double?

    static let kind = "JanartysFreezer"
    static var fileURL: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.com.janartys.app")?
            .appendingPathComponent("freezer-menu.json")
    }

    static func read() -> FreezerMenu? {
        guard let url = fileURL, let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(Self.self, from: data)
    }
}
