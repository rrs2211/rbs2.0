import SwiftUI

@main
struct OneRBShahApp: App {
    @State private var doorsOpen = ProcessInfo.processInfo.arguments.contains("-skipDoors")
    var body: some Scene {
        WindowGroup {
            ZStack {
                TabView {
                    HomeView().tabItem { Label("Home", systemImage: "house") }
                    DatesView().tabItem { Label("Due dates", systemImage: "calendar") }
                    ToolsView().tabItem { Label("Tools", systemImage: "function") }
                    MoreView().tabItem { Label("More", systemImage: "ellipsis.circle") }
                }
                .tint(.brand)
                if !doorsOpen { Doors { doorsOpen = true } }
            }
        }
    }
}

enum Site {
    static let root = URL(string: "https://rbshah.co.in")!
    static func page(_ path: String) -> URL { URL(string: path, relativeTo: root)!.absoluteURL }
}

extension Color {
    static let navy = Color("Navy")
    static let brand = Color("Brand")
}

/// The website's welcome: two doors with the logo seal, which open onto the home screen.
struct Doors: View {
    var done: () -> Void
    @State private var open = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        GeometryReader { g in
            let half = g.size.width / 2
            ZStack {
                HStack(spacing: 0) {
                    door.offset(x: open ? -half : 0)
                    door.offset(x: open ? half : 0)
                }
                VStack(spacing: 18) {
                    Image("Mark").resizable().scaledToFit().frame(width: 92)
                        .padding(26).background(Circle().fill(.white))
                    Text("Kem cho! Come in.").font(.custom("Caveat-Bold", size: 38)).foregroundStyle(.white)
                }
                .opacity(open ? 0 : 1)
            }
            .frame(width: g.size.width, height: g.size.height)
        }
        .ignoresSafeArea()
        .contentShape(Rectangle())
        .onTapGesture { finish() }
        .task { try? await Task.sleep(nanoseconds: 1_300_000_000); finish() }
        .accessibilityHidden(true)
    }

    private var door: some View {
        Rectangle().fill(Color.navy)
            .overlay(RoundedRectangle(cornerRadius: 6).stroke(.white.opacity(0.18), lineWidth: 1.5).padding(18).padding(.vertical, 50))
            .overlay(Rectangle().stroke(.white.opacity(0.12), lineWidth: 1))
    }

    private func finish() {
        guard !open else { return }
        if reduceMotion { open = true; done(); return }
        withAnimation(.easeInOut(duration: 0.8)) { open = true }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8, execute: done)
    }
}
