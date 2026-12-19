import SwiftUI

/// Account + shared-wallet panel. Reads the live session via `/api/auth/me`.
/// Native Clerk sign-in and IAP wallet top-up land in milestone 3 — this panel
/// shows real session state today and is the surface those wire into.
struct AccountView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form {
                Section("Session") {
                    switch model.auth {
                    case .unknown:
                        HStack { ProgressView().controlSize(.small); Text("Checking session…") }
                    case .guest:
                        Label("Not signed in — quoting as guest", systemImage: "person.crop.circle.badge.questionmark")
                        Text("Instant quotes and spatial inspection work without an account. Sign in to save parts, track orders and use your token wallet.")
                            .font(.caption).foregroundStyle(.secondary)
                    case .signedIn(let u):
                        LabeledContent("Signed in", value: u.email)
                        if let name = u.name { LabeledContent("Name", value: name) }
                        if let plan = u.plan { LabeledContent("Plan", value: plan.capitalized) }
                    }
                }

                Section("Token wallet") {
                    if let balance = model.tokenBalance {
                        LabeledContent("Balance", value: "\(balance) tokens")
                        Text("1 token = 1¢ · \(Money.format(cents: balance)) value")
                            .font(.caption).foregroundStyle(.secondary)
                    } else {
                        Label("Wallet balance unavailable", systemImage: "wallet.bifold")
                        Text("Shown once native sign-in is wired (milestone 3). Top-ups use the shared IAP token packs com.threedbuildbot.app.tokens.{small,medium,large}.")
                            .font(.caption).foregroundStyle(.secondary)
                    }
                }

                Section {
                    Button {
                        Task { await model.refreshAuth() }
                    } label: {
                        Label("Refresh session", systemImage: "arrow.clockwise")
                    }
                } footer: {
                    Text("Native Clerk sign-in (clerk-ios SDK) is the next milestone; this reads the same session the website and iOS/Android shells use.")
                }
            }
            .navigationTitle("Account")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
        }
        .frame(minWidth: 460, minHeight: 440)
    }
}
