import Foundation

// MARK: - Request / response models for the live 3DBuildBot web API.
// These mirror the exact JSON contract of the Next.js routes the website and
// the iOS/Android shells already use, so the visionOS app talks to the same
// backend — no separate service.
//
//   POST /api/quote      → QuoteResponse   (public, deterministic quote engine)
//   GET  /api/auth/me    → MeResponse      (Clerk session → local user)

/// Body for `POST /api/quote`. Matches `schema` in src/app/api/quote/route.ts.
struct QuoteRequest: Codable {
    var partName: String
    var volumeCm3: Double
    var bboxMm: BBox
    var triangleCount: Int?
    var processSlug: String
    var materialSlug: String
    var quantity: Int
    var finish: String?
    var expedite: String?

    struct BBox: Codable, Hashable {
        var x: Double
        var y: Double
        var z: Double
    }
}

/// Response envelope from `POST /api/quote`.
/// Extra keys merged in by `applyCapacity` on `quote` are ignored by the decoder.
struct QuoteResponse: Decodable {
    let ok: Bool
    let quote: Quote?
    let dfm: DFM?
    let successScore: PrintSuccess?
    let error: String?
}

struct Quote: Decodable {
    let unitPriceCents: Int
    let totalPriceCents: Int
    let currency: String
    let leadTimeDays: String
    let costDrivers: [CostDriver]
    let volumeDiscountPct: Int
    let compatible: Bool
    let reason: String?

    var unitPrice: String { Money.format(cents: unitPriceCents) }
    var totalPrice: String { Money.format(cents: totalPriceCents) }
}

struct CostDriver: Decodable, Identifiable, Hashable {
    let label: String
    let cents: Int
    let pct: Int?
    var id: String { label }
    var amount: String { Money.format(cents: cents) }
}

struct DFM: Decodable {
    let summary: String
    let issues: [DFMIssue]
}

struct DFMIssue: Decodable, Identifiable, Hashable {
    /// "info" | "warn" | "error"
    let level: String
    let text: String
    var id: String { level + "·" + text }
}

/// `successScore` from print-success.ts: { score, band, factors:[{label,delta}] }.
struct PrintSuccess: Decodable {
    let score: Double
    let band: String          // "high" | "medium" | "low"
    let factors: [SuccessFactor]
    var scoreInt: Int { Int(score.rounded()) }
}

struct SuccessFactor: Decodable, Identifiable, Hashable {
    let label: String
    let delta: Double
    var id: String { label }
}

// MARK: - Auth

/// `GET /api/auth/me` → { ok, user } | 401 { ok:false, user:null }.
struct MeResponse: Decodable {
    let ok: Bool
    let user: MeUser?
}

struct MeUser: Decodable {
    let id: String
    let email: String
    let name: String?
    let teamId: String?
    let plan: String?
    let role: String?
    let isAdmin: Bool?
}

// MARK: - Formatting

enum Money {
    /// 1 token = 1¢ in the shared wallet, and the API speaks in integer cents.
    static func format(cents: Int) -> String {
        let neg = cents < 0
        let dollars = Double(abs(cents)) / 100.0
        let f = NumberFormatter()
        f.numberStyle = .currency
        f.currencyCode = "USD"
        f.maximumFractionDigits = 2
        let s = f.string(from: NSNumber(value: dollars)) ?? String(format: "$%.2f", dollars)
        return neg ? "−\(s)" : s
    }
}
