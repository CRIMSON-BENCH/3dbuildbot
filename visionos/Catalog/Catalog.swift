import Foundation

// Mirrors the subset of src/data/processes.ts + src/data/materials.ts needed to
// build a *compatible* quote request. Process `slug` and material `slug` match
// the backend exactly, and `materials` here are filtered to each process's
// compatible set (material.processes must include process.code on the server).

struct ManufProcess: Identifiable, Hashable {
    let slug: String       // "fdm" | "sls" | "sla" | "mjf" | "cnc-machining"
    let name: String
    let short: String
    let lead: String
    var id: String { slug }
}

struct ManufMaterial: Identifiable, Hashable {
    let slug: String
    let name: String
    var id: String { slug }
}

/// A ready-to-quote part: bundled geometry stats so the native app can price a
/// real part without a client-side STL parser (the web widget parses in-browser;
/// here we ship representative geometry for the demo CAD + a few presets).
struct SamplePart: Identifiable, Hashable {
    let id: String
    let name: String
    let detail: String
    let volumeCm3: Double
    let bboxMm: QuoteRequest.BBox
    let triangleCount: Int
    /// usdz resource name in the bundle (nil → no 3D model, uses the hero part).
    let modelName: String?
    /// A sensible default (process, material) that is compatible on the server.
    let defaultProcess: String
    let defaultMaterial: String
}

enum Catalog {
    static let processes: [ManufProcess] = [
        .init(slug: "cnc-machining", name: "CNC Machining", short: "CNC 3/5-axis", lead: "5–7 days"),
        .init(slug: "fdm", name: "FDM", short: "Fused Deposition Modeling", lead: "2–4 days"),
        .init(slug: "sla", name: "SLA", short: "Stereolithography", lead: "2–4 days"),
        .init(slug: "sls", name: "SLS", short: "Selective Laser Sintering", lead: "3–5 days"),
        .init(slug: "mjf", name: "MJF", short: "Multi Jet Fusion", lead: "3–5 days")
    ]

    /// Compatible materials per process slug (subset; all build server-side).
    static let materialsByProcess: [String: [ManufMaterial]] = [
        "cnc-machining": [
            .init(slug: "aluminum-6061", name: "Aluminum 6061-T6"),
            .init(slug: "aluminum-7075", name: "Aluminum 7075-T6"),
            .init(slug: "stainless-steel-303", name: "Stainless 303"),
            .init(slug: "titanium-ti6al4v", name: "Titanium Ti-6Al-4V"),
            .init(slug: "delrin-pom", name: "Delrin / POM-C")
        ],
        "fdm": [
            .init(slug: "pla", name: "PLA"),
            .init(slug: "abs", name: "ABS"),
            .init(slug: "polycarbonate", name: "Polycarbonate"),
            .init(slug: "carbon-fiber-nylon", name: "Carbon-Fiber Nylon")
        ],
        "sla": [
            .init(slug: "clear-resin", name: "Clear Resin"),
            .init(slug: "tough-resin", name: "Tough Resin"),
            .init(slug: "high-temp-resin", name: "High-Temp Resin")
        ],
        "sls": [
            .init(slug: "pa12-nylon", name: "PA12 Nylon"),
            .init(slug: "pa11-nylon", name: "PA11 Nylon"),
            .init(slug: "carbon-fiber-nylon", name: "Carbon-Fiber Nylon")
        ],
        "mjf": [
            .init(slug: "pa12-nylon", name: "PA12 Nylon"),
            .init(slug: "pa11-nylon", name: "PA11 Nylon"),
            .init(slug: "tpu-95a", name: "TPU 95A")
        ]
    ]

    static func materials(for processSlug: String) -> [ManufMaterial] {
        materialsByProcess[processSlug] ?? []
    }

    static let finishes = ["standard", "bead-blast", "anodize2", "powder-coat"]
    static let expedites = ["standard", "economy", "rush2", "rush1"]

    /// The hero part is the bundled machined bracket (SampleCAD.usdz). Geometry
    /// stats are measured from the generated model (plate + boss + shaft + ribs).
    static let parts: [SamplePart] = [
        .init(
            id: "motor-mount",
            name: "Motor-Mount Bracket",
            detail: "Machined aluminum assembly — base plate, boss, stepped shaft, gusset ribs.",
            volumeCm3: 214.0,
            bboxMm: .init(x: 120, y: 68, z: 90),
            triangleCount: 18240,
            modelName: "SampleCAD",
            defaultProcess: "cnc-machining",
            defaultMaterial: "aluminum-6061"
        ),
        .init(
            id: "enclosure-lid",
            name: "Enclosure Lid",
            detail: "Thin-wall housing cover with mounting tabs — a classic FDM/SLS part.",
            volumeCm3: 42.5,
            bboxMm: .init(x: 90, y: 14, z: 70),
            triangleCount: 9600,
            modelName: "SampleCAD",
            defaultProcess: "fdm",
            defaultMaterial: "pla"
        ),
        .init(
            id: "optical-mount",
            name: "Optical Mount",
            detail: "Tight-tolerance resin prototype for a lens cell.",
            volumeCm3: 28.0,
            bboxMm: .init(x: 55, y: 40, z: 40),
            triangleCount: 15400,
            modelName: "SampleCAD",
            defaultProcess: "sla",
            defaultMaterial: "clear-resin"
        )
    ]
}
