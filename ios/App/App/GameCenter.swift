import Capacitor
import GameKit
import UIKit

/// Registers the app's own plugins (Game Center, the iCloud save and the widget bridge live in the app, not in node_modules).
class GameBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(GameCenterPlugin())
        bridge?.registerPluginInstance(CloudSavePlugin())
        bridge?.registerPluginInstance(HomeWidgetPlugin())
    }
}

/// Game Center for Word Tower: sign-in, leaderboard scores, achievements and the dashboard.
/// The web side (src/gameCenter.ts) decides what to send; IDs are set up in App Store Connect
/// (see docs/game-center.md). Every call resolves quietly when the player isn't signed in.
@objc(GameCenterPlugin)
public class GameCenterPlugin: CAPPlugin, CAPBridgedPlugin, GKGameCenterControllerDelegate {
    public let identifier = "GameCenterPlugin"
    public let jsName = "GameCenter"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "signIn", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "submitScores", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "reportAchievements", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showDashboard", returnType: CAPPluginReturnPromise)
    ]

    private var signInCalls: [CAPPluginCall] = []
    private var handlerSet = false

    /// Sign the player in (Game Center shows its own sheet the first time, or a "Welcome back" banner).
    @objc func signIn(_ call: CAPPluginCall) {
        let player = GKLocalPlayer.local
        if player.isAuthenticated {
            call.resolve(["signedIn": true])
            return
        }
        DispatchQueue.main.async {
            self.signInCalls.append(call)
            if self.handlerSet { return }
            self.handlerSet = true
            // GameKit calls this again whenever the sign-in state changes; settle waiting calls each time.
            player.authenticateHandler = { [weak self] viewController, _ in
                guard let self = self else { return }
                if let viewController = viewController {
                    self.bridge?.viewController?.present(viewController, animated: true)
                    return
                }
                let calls = self.signInCalls
                self.signInCalls = []
                calls.forEach { $0.resolve(["signedIn": player.isAuthenticated]) }
            }
        }
    }

    /// scores: [{ leaderboard: String, score: Int }]
    @objc func submitScores(_ call: CAPPluginCall) {
        let player = GKLocalPlayer.local
        guard player.isAuthenticated else {
            call.resolve(["sent": false])
            return
        }
        let scores = call.getArray("scores", JSObject.self) ?? []
        let group = DispatchGroup()
        let lock = NSLock()
        var failed = false
        for entry in scores {
            guard let id = entry["leaderboard"] as? String, let score = entry["score"] as? NSNumber else { continue }
            group.enter()
            GKLeaderboard.submitScore(score.intValue, context: 0, player: player, leaderboardIDs: [id]) { error in
                if error != nil {
                    lock.lock()
                    failed = true
                    lock.unlock()
                }
                group.leave()
            }
        }
        group.notify(queue: .main) {
            call.resolve(["sent": !failed])
        }
    }

    /// achievements: [{ id: String, percent: Double }]; complete ones show Game Center's banner.
    @objc func reportAchievements(_ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated else {
            call.resolve(["sent": false])
            return
        }
        let list: [GKAchievement] = (call.getArray("achievements", JSObject.self) ?? []).compactMap { entry in
            guard let id = entry["id"] as? String, let percent = entry["percent"] as? NSNumber else { return nil }
            let achievement = GKAchievement(identifier: id)
            achievement.percentComplete = min(100, max(0, percent.doubleValue))
            achievement.showsCompletionBanner = true
            return achievement
        }
        if list.isEmpty {
            call.resolve(["sent": true])
            return
        }
        GKAchievement.report(list) { error in
            call.resolve(["sent": error == nil])
        }
    }

    /// view: "leaderboards" (default) or "achievements".
    @objc func showDashboard(_ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated else {
            call.resolve(["shown": false])
            return
        }
        let state: GKGameCenterViewControllerState = call.getString("view") == "achievements" ? .achievements : .leaderboards
        DispatchQueue.main.async {
            let dashboard = GKGameCenterViewController(state: state)
            dashboard.gameCenterDelegate = self
            self.bridge?.viewController?.present(dashboard, animated: true)
            call.resolve(["shown": true])
        }
    }

    public func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
        gameCenterViewController.dismiss(animated: true)
    }
}
