import SwiftUI

/// The windowed panel that sits beside the CAD volume: instant quote, cost
/// breakdown, DFM verdict and the deterministic print-success score — all from
/// the live `/api/quote` response.
struct QuoteInspectorView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            header
            Divider()
            switch model.quoteState {
            case .idle:
                placeholder
            case .loading:
                loading
            case .failed(let msg):
                failure(msg)
            case .loaded(let q, let dfm, let success):
                loaded(q, dfm, success)
            }
            Spacer(minLength: 0)
        }
        .padding(22)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Instant quote")
                .font(.title2).bold()
            Text("\(model.selectedPart.name) · \(processName) · \(materialName)")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
    }

    private var placeholder: some View {
        ContentUnavailableView {
            Label("No quote yet", systemImage: "cube.transparent")
        } description: {
            Text("Pick a process, material and quantity, then tap **Get instant quote**.")
        }
        .frame(maxWidth: .infinity)
    }

    private var loading: some View {
        HStack(spacing: 12) {
            ProgressView()
            Text("Pricing against the live quote engine…")
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.vertical, 8)
    }

    private func failure(_ msg: String) -> some View {
        Label {
            Text(msg)
        } icon: {
            Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(.orange)
        }
        .padding(.vertical, 8)
    }

    @ViewBuilder
    private func loaded(_ q: Quote, _ dfm: DFM?, _ success: PrintSuccess?) -> some View {
        // Price headline
        HStack(alignment: .firstTextBaseline, spacing: 14) {
            VStack(alignment: .leading, spacing: 2) {
                Text(q.totalPrice).font(.system(size: 40, weight: .bold, design: .rounded))
                Text("\(q.unitPrice) / unit · qty \(model.quantity)")
                    .font(.callout).foregroundStyle(.secondary)
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 2) {
                Label(q.leadTimeDays, systemImage: "clock")
                    .font(.headline)
                if q.volumeDiscountPct > 0 {
                    Text("Volume −\(q.volumeDiscountPct)%")
                        .font(.caption).foregroundStyle(.green)
                }
            }
        }

        if let success {
            printSuccess(success)
        }

        // Cost drivers
        VStack(alignment: .leading, spacing: 8) {
            Text("Cost breakdown").font(.headline)
            ForEach(q.costDrivers) { d in
                HStack {
                    Text(d.label).font(.callout)
                    Spacer()
                    if let pct = d.pct { Text("\(pct)%").font(.caption).foregroundStyle(.secondary) }
                    Text(d.amount).font(.callout.monospacedDigit())
                        .foregroundStyle(d.cents < 0 ? .green : .primary)
                        .frame(width: 92, alignment: .trailing)
                }
            }
        }

        if let dfm {
            Divider()
            VStack(alignment: .leading, spacing: 8) {
                Label("DFM analysis", systemImage: "checkmark.seal")
                    .font(.headline)
                Text(dfm.summary).font(.callout).foregroundStyle(.secondary)
                ForEach(dfm.issues) { issue in
                    HStack(alignment: .top, spacing: 8) {
                        Image(systemName: icon(for: issue.level))
                            .foregroundStyle(color(for: issue.level))
                        Text(issue.text).font(.caption)
                    }
                }
            }
        }
    }

    private func printSuccess(_ s: PrintSuccess) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Label("Print-success", systemImage: "gauge.with.dots.needle.67percent")
                    .font(.headline)
                Spacer()
                Text("\(s.scoreInt)%")
                    .font(.title3.bold())
                    .foregroundStyle(bandColor(s.band))
            }
            ProgressView(value: Double(s.scoreInt), total: 100)
                .tint(bandColor(s.band))
        }
        .padding(12)
        .background(.quaternary.opacity(0.4), in: RoundedRectangle(cornerRadius: 14))
    }

    // MARK: helpers
    private var processName: String {
        Catalog.processes.first { $0.slug == model.processSlug }?.name ?? model.processSlug
    }
    private var materialName: String {
        model.materials.first { $0.slug == model.materialSlug }?.name ?? model.materialSlug
    }
    private func icon(for level: String) -> String {
        switch level { case "error": return "xmark.octagon.fill"
                       case "warn": return "exclamationmark.triangle.fill"
                       default: return "info.circle.fill" }
    }
    private func color(for level: String) -> Color {
        switch level { case "error": return .red; case "warn": return .orange; default: return .blue }
    }
    private func bandColor(_ band: String) -> Color {
        switch band { case "high": return .green; case "medium": return .yellow; default: return .orange }
    }
}
