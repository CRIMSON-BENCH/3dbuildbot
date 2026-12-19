import Foundation

/// Talks to the live 3DBuildBot backend — the same Next.js API that powers the
/// website and the iOS/Android Capacitor shells. No bespoke service: the Vision
/// Pro app is a native client over the existing endpoints.
///
/// The UA marker mirrors the iOS (`3DBuildBotiOS`) / Android (`3DBuildBotAndroid`)
/// markers in capacitor.config.ts, so the web side can recognise the spatial
/// client if it ever needs to tailor a response.
actor APIClient {
    static let shared = APIClient()

    /// Production origin (= Capacitor `server.url`). Override for a preview build.
    static let baseURL = URL(string: "https://3dbuildbot.com")!

    private let session: URLSession
    private var sessionToken: String?

    init(session: URLSession? = nil) {
        if let session {
            self.session = session
        } else {
            let cfg = URLSessionConfiguration.default
            cfg.httpAdditionalHeaders = [
                "User-Agent": "3DBuildBot/1.0 (visionOS; 3DBuildBotVisionOS)",
                "Accept": "application/json"
            ]
            cfg.timeoutIntervalForRequest = 30
            cfg.waitsForConnectivity = true
            self.session = URLSession(configuration: cfg)
        }
    }

    /// Store a Clerk session token once native sign-in is wired (milestone 3).
    func setSessionToken(_ token: String?) { sessionToken = token }

    // MARK: Requests

    /// `POST /api/quote` — deterministic instant quote + free DFM preview.
    func fetchQuote(_ body: QuoteRequest) async throws -> QuoteResponse {
        var req = URLRequest(url: Self.baseURL.appendingPathComponent("api/quote"))
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        attachAuth(&req)
        req.httpBody = try JSONEncoder().encode(body)

        let (data, resp) = try await session.data(for: req)
        let status = (resp as? HTTPURLResponse)?.statusCode ?? 0
        // The route returns a decodable envelope for both 200 and 400 (ok:false).
        do {
            let decoded = try JSONDecoder().decode(QuoteResponse.self, from: data)
            if !decoded.ok && decoded.quote == nil {
                throw APIError.server(decoded.error ?? "Quote failed", status: status)
            }
            return decoded
        } catch let e as APIError {
            throw e
        } catch {
            throw APIError.decode(String(describing: error), status: status)
        }
    }

    /// `GET /api/auth/me` — current Clerk-backed user, or nil when signed out (401).
    func fetchMe() async throws -> MeUser? {
        var req = URLRequest(url: Self.baseURL.appendingPathComponent("api/auth/me"))
        req.httpMethod = "GET"
        attachAuth(&req)
        let (data, resp) = try await session.data(for: req)
        let status = (resp as? HTTPURLResponse)?.statusCode ?? 0
        if status == 401 { return nil }
        guard (200...299).contains(status) else {
            throw APIError.server("auth/me returned \(status)", status: status)
        }
        let decoded = try JSONDecoder().decode(MeResponse.self, from: data)
        return decoded.user
    }

    private func attachAuth(_ req: inout URLRequest) {
        if let token = sessionToken {
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
    }
}

enum APIError: LocalizedError {
    case server(String, status: Int)
    case decode(String, status: Int)

    var errorDescription: String? {
        switch self {
        case .server(let msg, let status): return "Server error (\(status)): \(msg)"
        case .decode(let msg, _): return "Could not read the response: \(msg)"
        }
    }
}
