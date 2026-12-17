import SwiftUI
import WidgetKit

// Word Tower's Home Screen and Lock Screen widget: the daily streak, today's tower and the last week.
// The app writes a small summary to the shared App Group (App/HomeWidget.swift, from src/widget.ts);
// the widget works out the day itself, so after midnight it shows the new tower without the app.
// Setup: docs/widget.md.

private let appGroup = "group.app.wordtower"

struct TowerState: Codable {
    var day: Int
    var streak: Int
    var shields: Int
    var floors: Int
    var done: Bool
    var top: Bool
    var week: [Int]
    var prizeIn: Int
    var floorsTotal: Int

    static let sample = TowerState(day: 0, streak: 12, shields: 1, floors: 4, done: false, top: false, week: [2, 2, 2, 2, 2, 2, 0], prizeIn: 2, floorsTotal: 7)
}

/// Daily tower number for a date (#1 is 16 November 2026), the same count as the game's.
func dailyNumber(_ date: Date = Date()) -> Int {
    let calendar = Calendar.current
    guard let first = calendar.date(from: DateComponents(year: 2026, month: 11, day: 16)) else { return 1 }
    let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: first), to: calendar.startOfDay(for: date)).day ?? 0
    return days + 1
}

struct TowerEntry: TimelineEntry {
    let date: Date
    let state: TowerState?
    let today: Int

    /// What the widget shows, worked out for the entry's day.
    var view: TowerView {
        TowerView(state: state, today: today)
    }
}

/// The summary as of a given day: today's climb if it was written today, else yesterday's streak at stake.
struct TowerView {
    let state: TowerState?
    let today: Int

    private var fresh: Bool { state?.day == today }
    private var yesterday: Bool { state.map { $0.day == today - 1 } ?? false }

    var streak: Int {
        guard let s = state else { return 0 }
        if fresh { return s.streak }
        // Written yesterday: the streak is still alive if yesterday was topped (or a shield can cover it).
        if yesterday && (s.top || s.shields > 0) { return s.streak }
        return 0
    }

    var floors: Int { fresh ? state?.floors ?? 0 : 0 }
    var top: Bool { fresh && state?.top == true }
    var done: Bool { fresh && state?.done == true }
    var total: Int { state?.floorsTotal ?? 7 }

    var title: String {
        if top { return "Topped!" }
        if done { return "Fell on floor \(floors + 1)" }
        if floors > 0 { return "Floor \(floors + 1) of \(total)" }
        return "New tower is up"
    }

    var subtitle: String {
        if top { return "Next tower at midnight" }
        if done { return "New tower at midnight" }
        if streak > 0, let s = state, s.prizeIn > 0, fresh || yesterday {
            let days = fresh ? s.prizeIn : max(1, s.prizeIn - 1)
            return days == 1 ? "Top it for a streak prize" : "Streak prize in \(days) days"
        }
        if streak > 0 { return "Keep the streak going" }
        return "7 floors, 3 to 9 letters"
    }

    /// Last 7 days ending today: 2 topped, 1 played, 0 not played.
    var week: [Int] {
        guard let s = state, s.week.count == 7 else { return Array(repeating: 0, count: 7) }
        let shift = today - s.day
        if shift <= 0 { return s.week }
        if shift >= 7 { return Array(repeating: 0, count: 7) }
        return Array(s.week.dropFirst(shift)) + Array(repeating: 0, count: shift)
    }
}

struct Provider: TimelineProvider {
    private func read() -> TowerState? {
        guard let data = UserDefaults(suiteName: appGroup)?.data(forKey: "state") else { return nil }
        return try? JSONDecoder().decode(TowerState.self, from: data)
    }

    func placeholder(in context: Context) -> TowerEntry {
        TowerEntry(date: Date(), state: .sample, today: 0)
    }

    func getSnapshot(in context: Context, completion: @escaping (TowerEntry) -> Void) {
        let state = read()
        completion(TowerEntry(date: Date(), state: state ?? .sample, today: state == nil ? 0 : dailyNumber()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<TowerEntry>) -> Void) {
        let now = Date()
        let calendar = Calendar.current
        let midnight = calendar.startOfDay(for: calendar.date(byAdding: .day, value: 1, to: now) ?? now)
        let state = read()
        let entries = [
            TowerEntry(date: now, state: state, today: dailyNumber(now)),
            TowerEntry(date: midnight, state: state, today: dailyNumber(midnight)),
        ]
        completion(Timeline(entries: entries, policy: .after(midnight.addingTimeInterval(60))))
    }
}

// MARK: - Look

private let violet = Color(red: 0.48, green: 0.29, blue: 1.0)
private let deep = Color(red: 0.25, green: 0.10, blue: 0.72)
private let mint = Color(red: 0.17, green: 0.88, blue: 0.68)
private let sun = Color(red: 1.0, green: 0.85, blue: 0.30)
private let flame = Color(red: 1.0, green: 0.55, blue: 0.20)

struct Bricks: View {
    let built: Int
    let total: Int
    let top: Bool

    var body: some View {
        HStack(alignment: .bottom, spacing: 3) {
            ForEach(0..<total, id: \.self) { i in
                RoundedRectangle(cornerRadius: 3, style: .continuous)
                    .fill(i < built ? (top && i == total - 1 ? sun : mint) : Color.white.opacity(0.18))
                    .frame(height: CGFloat(8 + i * 3))
            }
        }
    }
}

struct WeekDots: View {
    let week: [Int]

    var body: some View {
        HStack(spacing: 5) {
            ForEach(Array(week.enumerated()), id: \.offset) { item in
                Circle()
                    .fill(item.element == 2 ? mint : item.element == 1 ? flame.opacity(0.85) : Color.white.opacity(0.18))
                    .frame(width: 10, height: 10)
                    .overlay(Circle().stroke(Color.white.opacity(item.offset == 6 ? 0.9 : 0), lineWidth: 1.5))
            }
        }
    }
}

struct StreakBadge: View {
    let streak: Int

    var body: some View {
        HStack(spacing: 3) {
            Image(systemName: "flame.fill").foregroundStyle(streak > 0 ? flame : Color.white.opacity(0.5))
            Text("\(streak)").font(.system(size: 26, weight: .heavy, design: .rounded)).foregroundStyle(.white)
        }
    }
}

struct SmallView: View {
    let v: TowerView

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                StreakBadge(streak: v.streak)
                Spacer()
                Text("Daily").font(.system(size: 11, weight: .bold, design: .rounded)).foregroundStyle(sun)
            }
            Spacer(minLength: 0)
            Bricks(built: v.floors, total: v.total, top: v.top).frame(height: 28)
            Text(v.title).font(.system(size: 15, weight: .bold, design: .rounded)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.8)
            Text(v.subtitle).font(.system(size: 11, weight: .semibold, design: .rounded)).foregroundStyle(.white.opacity(0.75)).lineLimit(2)
        }
    }
}

struct MediumView: View {
    let v: TowerView

    var body: some View {
        HStack(spacing: 14) {
            VStack(alignment: .leading, spacing: 6) {
                Text("WORD TOWER").font(.system(size: 11, weight: .heavy, design: .rounded)).foregroundStyle(sun)
                StreakBadge(streak: v.streak)
                Text("day streak").font(.system(size: 11, weight: .semibold, design: .rounded)).foregroundStyle(.white.opacity(0.75))
                Spacer(minLength: 0)
                WeekDots(week: v.week)
            }
            VStack(alignment: .leading, spacing: 6) {
                Bricks(built: v.floors, total: v.total, top: v.top).frame(height: 34)
                Text(v.title).font(.system(size: 17, weight: .bold, design: .rounded)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.8)
                Text(v.subtitle).font(.system(size: 12, weight: .semibold, design: .rounded)).foregroundStyle(.white.opacity(0.75)).lineLimit(2)
            }
        }
    }
}

struct WordTowerWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: TowerEntry

    var body: some View {
        let v = entry.view
        switch family {
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: 0) {
                    Image(systemName: v.top ? "checkmark" : "flame.fill").font(.system(size: 13, weight: .bold))
                    Text("\(v.streak)").font(.system(size: 18, weight: .heavy, design: .rounded))
                }
            }
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 1) {
                Label("\(v.streak)-day streak", systemImage: "flame.fill").font(.system(size: 13, weight: .bold, design: .rounded))
                Text(v.title).font(.system(size: 13, weight: .semibold, design: .rounded))
                Text(v.subtitle).font(.system(size: 11, design: .rounded)).foregroundStyle(.secondary)
            }
        case .systemMedium:
            MediumView(v: v)
        default:
            SmallView(v: v)
        }
    }
}

@main
struct WordTowerWidget: Widget {
    let kind = "WordTowerWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            WordTowerWidgetView(entry: entry)
                .containerBackground(for: .widget) {
                    LinearGradient(colors: [violet, deep], startPoint: .topLeading, endPoint: .bottomTrailing)
                }
        }
        .configurationDisplayName("Daily tower")
        .description("Your streak and today's tower at a glance.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
    }
}
