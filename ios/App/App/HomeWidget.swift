import Capacitor
import Foundation
import WidgetKit

/// Shares the game's daily summary with the Home Screen widget (ios/App/widget-source) through the
/// App Group both targets belong to, then asks the widget to redraw. Until the widget target and the
/// App Group exist (docs/widget.md), this just writes to a store nothing reads.
@objc(HomeWidgetPlugin)
public class HomeWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HomeWidgetPlugin"
    public let jsName = "HomeWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)
    ]

    /// Must match `appGroup` in WordTowerWidget.swift and the App Groups capability of both targets.
    static let appGroup = "group.app.wordtower"

    @objc func update(_ call: CAPPluginCall) {
        guard let state = call.getString("state"), let data = state.data(using: .utf8) else {
            call.reject("A state is needed")
            return
        }
        UserDefaults(suiteName: HomeWidgetPlugin.appGroup)?.set(data, forKey: "state")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
