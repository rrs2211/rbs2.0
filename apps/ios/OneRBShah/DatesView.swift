import SwiftUI
import UserNotifications

struct DueDate: Codable, Identifiable {
    let date: String, area: String, what: String
    var id: String { date + area + what }
    var day: Date { DueDate.parser.date(from: date) ?? .distantPast }
    static let parser: DateFormatter = {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"; return f
    }()
}

/// Dates come from the website's compliance calendar. The last copy is kept, so the list opens without a connection.
@MainActor final class DueDates: ObservableObject {
    static let shared = DueDates()
    @Published private var all: [DueDate] = []
    @Published private(set) var reminders: Set<String> = []
    private let saved = URL.documentsDirectory.appending(path: "due-dates.json")

    var upcoming: [DueDate] {
        all.filter { $0.day >= Calendar.current.startOfDay(for: .now) }.sorted { $0.date < $1.date }
    }

    init() {
        for file in [saved, Bundle.main.url(forResource: "due-dates", withExtension: "json")].compactMap({ $0 }) {
            if let data = try? Data(contentsOf: file), let list = try? JSONDecoder().decode([DueDate].self, from: data) { all = list; break }
        }
    }

    func refresh() async {
        if let (data, _) = try? await URLSession.shared.data(from: Site.page("/api/due-dates")),
           let list = try? JSONDecoder().decode([DueDate].self, from: data), !list.isEmpty {
            all = list
            try? data.write(to: saved, options: .atomic)
        }
        let center = UNUserNotificationCenter.current()
        // A reminder whose date was moved or removed on the website must not fire.
        let known = Set(all.map(\.id)), pending = await center.pendingNotificationRequests().map(\.identifier)
        center.removePendingNotificationRequests(withIdentifiers: pending.filter { !known.contains($0) })
        reminders = Set(pending).intersection(known)
    }

    /// Returns false when notifications are switched off for the app.
    func toggle(_ item: DueDate) async -> Bool {
        let center = UNUserNotificationCenter.current()
        if reminders.remove(item.id) != nil {
            center.removePendingNotificationRequests(withIdentifiers: [item.id])
            return true
        }
        guard (try? await center.requestAuthorization(options: [.alert, .sound])) == true else { return false }
        let content = UNMutableNotificationContent()
        content.title = "Due tomorrow: \(item.area)"
        content.body = item.what
        content.sound = .default
        var when = Calendar.current.dateComponents([.year, .month, .day], from: DueDates.reminderDay(item))
        when.hour = 10
        let trigger = UNCalendarNotificationTrigger(dateMatching: when, repeats: false)
        try? await center.add(UNNotificationRequest(identifier: item.id, content: content, trigger: trigger))
        reminders.insert(item.id)
        return true
    }

    static func reminderDay(_ item: DueDate) -> Date { Calendar.current.date(byAdding: .day, value: -1, to: item.day)! }
    /// True while 10 am on the day before is still ahead.
    static func canRemind(_ item: DueDate) -> Bool {
        Calendar.current.date(bySettingHour: 10, minute: 0, second: 0, of: reminderDay(item))! > .now
    }
}

struct DatesView: View {
    @StateObject private var dates = DueDates.shared
    @State private var blocked = false

    var body: some View {
        NavigationStack {
            List {
                Section {
                    ForEach(dates.upcoming) { item in
                        HStack(alignment: .top) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text("\(item.day.formatted(date: .abbreviated, time: .omitted)), \(item.area)")
                                    .font(.subheadline.weight(.semibold)).foregroundStyle(Color.brand)
                                Text(item.what)
                            }
                            Spacer()
                            if DueDates.canRemind(item) {
                                let on = dates.reminders.contains(item.id)
                                Button { Task { blocked = !(await dates.toggle(item)) } } label: {
                                    Image(systemName: on ? "bell.fill" : "bell").font(.title3).frame(minWidth: 44, minHeight: 44)
                                }
                                .buttonStyle(.borderless)
                                .accessibilityLabel(on ? "Remove reminder" : "Remind me the day before")
                            }
                        }
                    }
                } footer: {
                    Text("Tap a bell for a reminder at 10 am the day before. Dates move when the Government extends them, so check the official portal before you file.")
                }
            }
            .navigationTitle("Due dates")
            .refreshable { await dates.refresh() }
            .task { await dates.refresh() }
            .alert("Notifications are off", isPresented: $blocked) {
                Button("Open Settings") { UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!) }
                Button("Not now", role: .cancel) {}
            } message: { Text("Allow notifications for One RB Shah to get reminders.") }
        }
    }
}
