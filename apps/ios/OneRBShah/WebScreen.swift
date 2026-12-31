import SwiftUI
import WebKit

struct WebPage: Identifiable { let id = UUID(); let title: String; let url: URL }

struct WebScreen: View {
    let page: WebPage
    @Environment(\.dismiss) private var dismiss
    @StateObject private var web = WebModel()

    var body: some View {
        NavigationStack {
            WebView(web: web)
                .overlay { if web.loading { ProgressView().controlSize(.large) } }
                .overlay {
                    if web.failed {
                        VStack(spacing: 12) {
                            Image(systemName: "wifi.slash").font(.largeTitle)
                            Text("This page didn't open. Check your connection.").multilineTextAlignment(.center)
                            Button("Try again") { web.open(page.url) }.buttonStyle(.borderedProminent)
                        }
                        .padding().frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(.systemBackground))
                    }
                }
                .navigationTitle(page.title).navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Done") { dismiss() } }
                    ToolbarItem(placement: .primaryAction) {
                        Button { web.view.goBack() } label: { Image(systemName: "chevron.backward") }
                            .disabled(!web.canGoBack).accessibilityLabel("Back")
                    }
                }
        }
        .onAppear { if web.view.url == nil { web.open(page.url) } }
        .onChange(of: web.backToApp) { if $0 { dismiss() } }
        .sheet(item: $web.file) { ShareSheet(url: $0.url) }
        .fullScreenCover(item: $web.popup) { PopupScreen(popup: $0) }
    }
}

/// A report that TaskHub opens in a new window, ready to print or save as PDF.
struct PopupScreen: View {
    let popup: Popup
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            PlainWebView(view: popup.view)
                .navigationTitle("Report").navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Done") { dismiss() } }
                    ToolbarItem(placement: .primaryAction) {
                        Button { WebModel.printPage(popup.view) } label: { Image(systemName: "square.and.arrow.up") }.accessibilityLabel("Print or save as PDF")
                    }
                }
        }
    }
}

struct Popup: Identifiable { let id = UUID(); let view: WKWebView }
struct SavedFile: Identifiable { let id = UUID(); let url: URL }

final class WebModel: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandler {
    @Published var loading = true
    @Published var failed = false
    @Published var canGoBack = false
    @Published var backToApp = false
    @Published var popup: Popup?
    @Published var file: SavedFile?
    private var saving: URL?
    private var backWatch: NSKeyValueObservation?

    lazy var view: WKWebView = {
        let config = WKWebViewConfiguration()
        config.applicationNameForUserAgent = "OneRBShahApp/1.0"
        // WKWebView ignores window.print(), so pages ask the app to print instead.
        config.userContentController.addUserScript(WKUserScript(source: "window.print=function(){webkit.messageHandlers.print.postMessage(0)}", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.add(WeakHandler(self), name: "print")
        let v = WKWebView(frame: .zero, configuration: config)
        v.navigationDelegate = self; v.uiDelegate = self
        v.allowsBackForwardNavigationGestures = true
        backWatch = v.observe(\.canGoBack) { [weak self] v, _ in DispatchQueue.main.async { self?.canGoBack = v.canGoBack } }
        return v
    }()

    func open(_ url: URL) { failed = false; loading = true; view.load(URLRequest(url: url)) }

    static func printPage(_ v: WKWebView) {
        let job = UIPrintInteractionController.shared
        job.printFormatter = v.viewPrintFormatter()
        job.present(animated: true)
    }

    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        if let v = message.webView { WebModel.printPage(v) }
    }

    // Our own pages stay in the app. Other sites, and TaxTalk with its own accounts, open in Safari.
    func webView(_ v: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, let scheme = url.scheme else { return decisionHandler(.cancel) }
        if action.shouldPerformDownload { return decisionHandler(.download) }
        if action.targetFrame?.isMainFrame == false || ["about", "blob", "data"].contains(scheme) { return decisionHandler(.allow) }
        let ours = url.host == "rbshah.co.in" || url.host == "www.rbshah.co.in"
        // Links to the web version of the home screen return to this app's own.
        if ours, url.path == "/app" || url.path == "/app/" { backToApp = true; return decisionHandler(.cancel) }
        if ours, !url.path.hasPrefix("/taxtalk/app") { return decisionHandler(.allow) }
        UIApplication.shared.open(url)
        decisionHandler(.cancel)
    }
    func webView(_ v: WKWebView, decidePolicyFor response: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(response.canShowMIMEType ? .allow : .download)
    }
    func webView(_ v: WKWebView, didFinish n: WKNavigation!) { loading = false }
    func webView(_ v: WKWebView, didFail n: WKNavigation!, withError e: Error) { loading = false }
    func webView(_ v: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) {
        loading = false
        // Error 102: the link was handed to Safari or to a download, which is not a failure. 999 means cancelled.
        if ![102, NSURLErrorCancelled].contains((e as NSError).code) { failed = true }
    }
    func webViewWebContentProcessDidTerminate(_ v: WKWebView) { v.reload() }

    func webView(_ v: WKWebView, createWebViewWith config: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, !url.absoluteString.isEmpty, url.scheme != "about" {
            if url.host == "rbshah.co.in" { v.load(action.request) } else { UIApplication.shared.open(url) }
            return nil
        }
        let new = WKWebView(frame: .zero, configuration: config)
        new.uiDelegate = self
        popup = Popup(view: new)
        return new
    }
    func webViewDidClose(_ v: WKWebView) { if popup?.view === v { popup = nil } }

    // Downloads, such as a ledger file, go to the share sheet.
    func webView(_ v: WKWebView, navigationAction: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
    func webView(_ v: WKWebView, navigationResponse: WKNavigationResponse, didBecome d: WKDownload) { d.delegate = self; loading = false }
    func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename name: String, completionHandler: @escaping (URL?) -> Void) {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        saving = folder.appending(path: name)
        completionHandler(saving)
    }
    func downloadDidFinish(_ d: WKDownload) { if let saving { file = SavedFile(url: saving) } }

    // TaskHub asks questions with confirm() and prompt(), which a web view leaves to the app.
    func webView(_ v: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping () -> Void) {
        ask(v, m, cancel: false) { _ in completionHandler() }
    }
    func webView(_ v: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        ask(v, m) { completionHandler($0 != nil) }
    }
    func webView(_ v: WKWebView, runJavaScriptTextInputPanelWithPrompt m: String, defaultText: String?, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        ask(v, m, field: defaultText ?? "") { completionHandler($0) }
    }
    private func ask(_ v: WKWebView, _ message: String, cancel: Bool = true, field: String? = nil, then: @escaping (String?) -> Void) {
        var top = v.window?.rootViewController
        while let next = top?.presentedViewController { top = next }
        guard let top else { return then(nil) }
        let box = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        if let field { box.addTextField { $0.text = field } }
        if cancel { box.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in then(nil) }) }
        box.addAction(UIAlertAction(title: "OK", style: .default) { _ in then(box.textFields?.first?.text ?? "") })
        top.present(box, animated: true)
    }
}

/// The content controller keeps its handler alive, so it gets a weak link to the model.
private final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WebModel?
    init(_ t: WebModel) { target = t }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { target?.userContentController(c, didReceive: m) }
}

struct WebView: UIViewRepresentable {
    let web: WebModel
    func makeUIView(context: Context) -> WKWebView { web.view }
    func updateUIView(_ v: WKWebView, context: Context) {}
}
struct PlainWebView: UIViewRepresentable {
    let view: WKWebView
    func makeUIView(context: Context) -> WKWebView { view }
    func updateUIView(_ v: WKWebView, context: Context) {}
}
struct ShareSheet: UIViewControllerRepresentable {
    let url: URL
    func makeUIViewController(context: Context) -> UIActivityViewController { UIActivityViewController(activityItems: [url], applicationActivities: nil) }
    func updateUIViewController(_ v: UIActivityViewController, context: Context) {}
}
