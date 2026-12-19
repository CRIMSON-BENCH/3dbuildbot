import SwiftUI
import Observation

/// Shared, observable state for every window/volume in the app.
@Observable
@MainActor
final class AppModel {

    // MARK: Part + spec selection
    var selectedPart: SamplePart = Catalog.parts[0]
    var processSlug: String = Catalog.parts[0].defaultProcess
    var materialSlug: String = Catalog.parts[0].defaultMaterial
    var quantity: Int = 1
    var finish: String = "standard"
    var expedite: String = "standard"

    // MARK: Quote lifecycle
    enum QuoteState {
        case idle
        case loading
        case loaded(Quote, DFM?, PrintSuccess?)
        case failed(String)
    }
    var quoteState: QuoteState = .idle

    // MARK: Auth / wallet
    enum AuthState: Equatable {
        case unknown
        case guest
        case signedIn(MeUser)

        static func == (l: AuthState, r: AuthState) -> Bool {
            switch (l, r) {
            case (.unknown, .unknown), (.guest, .guest): return true
            case let (.signedIn(a), .signedIn(b)): return a.id == b.id
            default: return false
            }
        }
    }
    var auth: AuthState = .unknown
    /// Shared token wallet balance (1 token = 1¢). nil until a wallet endpoint
    /// is wired (see notes to mother). Shown when known.
    var tokenBalance: Int?

    // MARK: Model manipulation (shared so the window + volume stay in sync)
    var autoSpin: Bool = true

    // MARK: Derived
    var materials: [ManufMaterial] { Catalog.materials(for: processSlug) }

    func selectPart(_ part: SamplePart) {
        selectedPart = part
        processSlug = part.defaultProcess
        materialSlug = part.defaultMaterial
        quoteState = .idle
    }

    func selectProcess(_ slug: String) {
        processSlug = slug
        // Keep material valid for the new process.
        if !materials.contains(where: { $0.slug == materialSlug }) {
            materialSlug = materials.first?.slug ?? materialSlug
        }
        quoteState = .idle
    }

    // MARK: Actions

    func requestQuote() async {
        quoteState = .loading
        let body = QuoteRequest(
            partName: selectedPart.name,
            volumeCm3: selectedPart.volumeCm3,
            bboxMm: selectedPart.bboxMm,
            triangleCount: selectedPart.triangleCount,
            processSlug: processSlug,
            materialSlug: materialSlug,
            quantity: quantity,
            finish: finish == "standard" ? nil : finish,
            expedite: expedite == "standard" ? nil : expedite
        )
        do {
            let resp = try await APIClient.shared.fetchQuote(body)
            if let q = resp.quote, q.compatible {
                quoteState = .loaded(q, resp.dfm, resp.successScore)
            } else if let q = resp.quote {
                quoteState = .failed(q.reason ?? "This material isn’t offered on that process.")
            } else {
                quoteState = .failed(resp.error ?? "Quote failed.")
            }
        } catch {
            quoteState = .failed(error.localizedDescription)
        }
    }

    func refreshAuth() async {
        do {
            if let user = try await APIClient.shared.fetchMe() {
                auth = .signedIn(user)
            } else {
                auth = .guest
            }
        } catch {
            auth = .guest
        }
    }
}
