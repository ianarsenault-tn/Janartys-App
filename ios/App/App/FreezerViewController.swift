import Capacitor
import Foundation
import WidgetKit

final class FreezerViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(FreezerWidgetPlugin())
    }
}

@objc(FreezerWidgetPlugin)
final class FreezerWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "FreezerWidgetPlugin"
    let jsName = "FreezerWidget"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)
    ]

    @objc func save(_ call: CAPPluginCall) {
        guard let json = call.getString("snapshot"), let data = json.data(using: .utf8),
              data.count <= 16384, let url = FreezerMenu.fileURL,
              let menu = try? JSONDecoder().decode(FreezerMenu.self, from: data),
              menu.names.count <= 8 else {
            call.reject("The widget menu or App Group is unavailable.")
            return
        }
        do {
            let snapshot = try JSONEncoder().encode(menu)
            if menu != FreezerMenu.read() {
                try snapshot.write(to: url, options: .atomic)
                WidgetCenter.shared.reloadTimelines(ofKind: FreezerMenu.kind)
            }
            call.resolve()
        } catch {
            call.reject("Could not save the widget menu.")
        }
    }
}
