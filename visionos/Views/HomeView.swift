import SwiftUI

/// The windowed home — mirrors the core web flow (choose a part → spec it →
/// instant quote) and launches the CAD volume. Left: part + spec controls.
/// Right: the live quote inspector.
struct HomeView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.openWindow) private var openWindow
    @State private var showAccount = false

    var body: some View {
        @Bindable var model = model
        NavigationSplitView {
            specColumn(model: model)
                .navigationTitle("3DBuildBot")
        } detail: {
            QuoteInspectorView()
        }
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    openWindow(id: "cad")
                } label: {
                    Label("Open in space", systemImage: "cube")
                }
            }
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    showAccount = true
                } label: {
                    Label("Account", systemImage: "person.crop.circle")
                }
            }
        }
        .sheet(isPresented: $showAccount) { AccountView() }
        .task { await model.refreshAuth() }
    }

    @ViewBuilder
    private func specColumn(model: AppModel) -> some View {
        @Bindable var model = model
        Form {
            Section("Part") {
                ForEach(Catalog.parts) { part in
                    Button {
                        model.selectPart(part)
                    } label: {
                        HStack {
                            Image(systemName: "cube.fill")
                                .foregroundStyle(part.id == model.selectedPart.id ? Color.accentColor : .secondary)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(part.name).font(.headline)
                                Text(part.detail).font(.caption).foregroundStyle(.secondary)
                                    .lineLimit(2)
                            }
                            Spacer()
                            if part.id == model.selectedPart.id {
                                Image(systemName: "checkmark.circle.fill").foregroundStyle(.tint)
                            }
                        }
                    }
                    .buttonStyle(.plain)
                }
            }

            Section("Process") {
                Picker("Process", selection: Binding(
                    get: { model.processSlug },
                    set: { model.selectProcess($0) }
                )) {
                    ForEach(Catalog.processes) { p in
                        Text(p.name).tag(p.slug)
                    }
                }
                .pickerStyle(.menu)

                Picker("Material", selection: $model.materialSlug) {
                    ForEach(model.materials) { m in
                        Text(m.name).tag(m.slug)
                    }
                }
                .pickerStyle(.menu)
            }

            Section("Options") {
                Stepper("Quantity: \(model.quantity)", value: $model.quantity, in: 1...5000)
                Picker("Finish", selection: $model.finish) {
                    ForEach(Catalog.finishes, id: \.self) { Text($0.capitalized).tag($0) }
                }
                Picker("Lead time", selection: $model.expedite) {
                    ForEach(Catalog.expedites, id: \.self) { Text(leadLabel($0)).tag($0) }
                }
            }

            Section {
                Button {
                    Task { await model.requestQuote() }
                } label: {
                    HStack {
                        Spacer()
                        if case .loading = model.quoteState {
                            ProgressView().controlSize(.small)
                        } else {
                            Label("Get instant quote", systemImage: "bolt.fill")
                        }
                        Spacer()
                    }
                }
                .buttonStyle(.borderedProminent)
                .disabled({ if case .loading = model.quoteState { return true }; return false }())
            }
        }
        .frame(minWidth: 340)
    }

    private func leadLabel(_ slug: String) -> String {
        switch slug {
        case "economy": return "Economy (cheaper)"
        case "rush2": return "Rush — 2 day"
        case "rush1": return "Rush — 1 day"
        default: return "Standard"
        }
    }
}
