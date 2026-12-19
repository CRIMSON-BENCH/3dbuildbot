import SwiftUI

/// Brand palette. (Accent is applied in code via `.tint(.brand)` so the target
/// needs no asset catalog yet; the submission build adds an AppIcon stack.)
extension Color {
    /// 3DBuildBot anodized blue — matches the web accent + the generated part's
    /// anodized shaft (0.11, 0.42, 0.95).
    static let brand = Color(red: 0.11, green: 0.42, blue: 0.95)
}
