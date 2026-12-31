import SwiftUI
import LocalAuthentication

struct HomeView: View {
    @StateObject private var dates = DueDates.shared
    @AppStorage("lockStaff") private var lockStaff = false
    @State private var page: WebPage?
    @State private var lockFailed = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Image("Mark").resizable().scaledToFit().frame(width: 78).accessibilityLabel("RB Shah Group")
                Text("Kem cho! Come in.").font(.custom("Caveat-Bold", size: 30, relativeTo: .title)).foregroundStyle(Color.brand)
                Text("Who is visiting today?").font(.system(.largeTitle, design: .serif)).padding(.bottom, 8)
                // The Client tile is left out until client sign-in is ready: Apple refuses apps with "coming soon" parts.
                Tile(icon: "checklist", title: "Staff", note: "Sign in to TaskHub") { Task { await openStaff() } }
                Tile(icon: "building.2", title: "Visitor", note: "Services, guides and news") {
                    page = WebPage(title: "RB Shah Group", url: Site.page("/"))
                }
                if let next = dates.upcoming.first {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("Next key date").font(.subheadline.weight(.semibold)).foregroundStyle(Color.brand)
                        Text(next.what).font(.headline)
                        Text("\(next.day.formatted(date: .long, time: .omitted)), \(next.area)").font(.subheadline).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(18)
                    .background(RoundedRectangle(cornerRadius: 16).fill(Color.brand.opacity(0.09)))
                    .padding(.top, 10)
                }
            }
            .padding(22)
        }
        .task { await dates.refresh() }
        .fullScreenCover(item: $page) { WebScreen(page: $0) }
        .alert("TaskHub is locked", isPresented: $lockFailed) {} message: { Text("Try again to unlock it.") }
    }

    private func openStaff() async {
        let context = LAContext()
        // No passcode on the phone means there is nothing to check against.
        if lockStaff, context.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) {
            let ok = (try? await context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "Open TaskHub")) ?? false
            if !ok { lockFailed = true; return }
        }
        page = WebPage(title: "TaskHub", url: Site.page("/rbs/?as=staff"))
    }
}

struct Tile: View {
    let icon: String, title: String, note: String
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            HStack(spacing: 16) {
                Image(systemName: icon).font(.title2).frame(width: 34).foregroundStyle(Color.brand)
                VStack(alignment: .leading, spacing: 3) {
                    Text(title).font(.title3.weight(.semibold))
                    Text(note).font(.subheadline).foregroundStyle(.secondary)
                }
                Spacer()
                Image(systemName: "chevron.right").foregroundStyle(.secondary)
            }
            .padding(20)
            .background(RoundedRectangle(cornerRadius: 16).fill(Color(.secondarySystemBackground)))
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier(title)
    }
}
