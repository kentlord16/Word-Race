import Capacitor
import Foundation

/// A copy of the save in iCloud key-value storage (the player's own iCloud, up to 1 MB), so a reinstall
/// or a new iPhone on the same Apple Account can bring progress back. The web side (src/backup.ts)
/// writes a compressed transfer code here and offers it back on a fresh install. Without the iCloud
/// capability this still works, just only on this device.
@objc(CloudSavePlugin)
public class CloudSavePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CloudSavePlugin"
    public let jsName = "CloudSave"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "put", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise)
    ]

    private let store = NSUbiquitousKeyValueStore.default
    private let codeKey = "save"
    private let timeKey = "savedAt"

    override public func load() {
        // Pull whatever iCloud has as soon as the app starts.
        store.synchronize()
    }

    @objc func put(_ call: CAPPluginCall) {
        guard let code = call.getString("code"), !code.isEmpty else {
            call.reject("A save code is needed")
            return
        }
        store.set(code, forKey: codeKey)
        store.set(Date().timeIntervalSince1970 * 1000, forKey: timeKey)
        store.synchronize()
        call.resolve()
    }

    @objc func get(_ call: CAPPluginCall) {
        store.synchronize()
        guard let code = store.string(forKey: codeKey) else {
            call.resolve([:])
            return
        }
        call.resolve(["code": code, "savedAt": store.double(forKey: timeKey)])
    }
}
