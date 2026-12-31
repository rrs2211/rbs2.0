import SwiftUI

struct ToolsView: View {
    @State private var page: WebPage?
    private let tools = [
        ("Income tax: old or new regime", "indianrupeesign.circle", "/tax-regime-calculator"),
        ("TDS calculator", "percent", "/tds-calculator"),
        ("Does TDS apply?", "questionmark.circle", "/tds-applicability-checker"),
        ("Does tax audit apply?", "doc.text.magnifyingglass", "/tax-audit-applicability-checker"),
        ("Capital gains", "chart.line.uptrend.xyaxis", "/capital-gains-calculator"),
        ("Gujarat subsidies", "building.columns", "/gujarat-industrial-subsidies"),
    ]
    var body: some View {
        NavigationStack {
            List {
                NavigationLink { EMIView() } label: { Label("Loan EMI", systemImage: "house.circle") }
                ForEach(tools, id: \.2) { tool in
                    Button { page = WebPage(title: tool.0, url: Site.page(tool.2)) } label: { Label(tool.0, systemImage: tool.1) }
                        .foregroundStyle(.primary)
                }
            }
            .navigationTitle("Tools")
            .fullScreenCover(item: $page) { WebScreen(page: $0) }
        }
    }
}

struct EMIView: View {
    @State private var amount: Double? = 2_500_000
    @State private var rate: Double? = 9
    @State private var years = 15

    private var emi: Double? {
        guard let amount, let rate, amount > 0, rate >= 0 else { return nil }
        let n = Double(years * 12), r = rate / 1200
        return r == 0 ? amount / n : amount * r * pow(1 + r, n) / (pow(1 + r, n) - 1)
    }
    private func rupees(_ v: Double) -> String {
        v.formatted(.currency(code: "INR").precision(.fractionLength(0)).locale(Locale(identifier: "en_IN")))
    }

    var body: some View {
        Form {
            Section("Loan") {
                LabeledContent("Amount (₹)") { TextField("Amount", value: $amount, format: .number).keyboardType(.numberPad).multilineTextAlignment(.trailing) }
                LabeledContent("Interest (% a year)") { TextField("Rate", value: $rate, format: .number).keyboardType(.decimalPad).multilineTextAlignment(.trailing) }
                Stepper("\(years) years", value: $years, in: 1...30)
            }
            if let emi, let amount {
                Section("What you pay") {
                    LabeledContent("Each month", value: rupees(emi)).font(.headline)
                    LabeledContent("Total interest", value: rupees(emi * Double(years * 12) - amount))
                    LabeledContent("Total paid", value: rupees(emi * Double(years * 12)))
                }
            }
        }
        .scrollDismissesKeyboard(.immediately)
        .navigationTitle("Loan EMI")
    }
}
