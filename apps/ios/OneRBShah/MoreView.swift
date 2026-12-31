import SwiftUI

struct MoreView: View {
    @AppStorage("lockStaff") private var lockStaff = false
    @State private var page: WebPage?
    private let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""

    var body: some View {
        NavigationStack {
            List {
                Section("Talk to us") {
                    Link(destination: URL(string: "tel:+917383876074")!) { Label("Call", systemImage: "phone") }
                    Link(destination: URL(string: "https://wa.me/917383876074")!) { Label("WhatsApp", systemImage: "message") }
                    Link(destination: URL(string: "mailto:taxation@rbshah.co.in")!) { Label("Email", systemImage: "envelope") }
                    row("Book a meeting", "calendar.badge.plus", "/book-a-meeting")
                }
                Section {
                    Toggle("Lock TaskHub", isOn: $lockStaff)
                } header: { Text("Staff") } footer: { Text("Asks for Face ID, Touch ID or your passcode each time you open TaskHub here.") }
                Section {
                    row("Privacy", "hand.raised", "/policies#apps")
                    row("Delete my account", "person.crop.circle.badge.minus", "/policies#delete-account")
                } header: { Text("About") } footer: { Text("One RB Shah \(version), by R B Shah Consultancy LLP") }
            }
            .navigationTitle("More")
            .fullScreenCover(item: $page) { WebScreen(page: $0) }
        }
    }
    private func row(_ title: String, _ icon: String, _ path: String) -> some View {
        Button { page = WebPage(title: title, url: Site.page(path)) } label: { Label(title, systemImage: icon) }
    }
}
