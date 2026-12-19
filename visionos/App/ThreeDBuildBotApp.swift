import SwiftUI

/// Native visionOS app for 3DBuildBot — instant CAD quoting on Apple Vision Pro.
///
/// Two scenes:
///  • a standard window (`main`) with the home/quote flow + inspector, and
///  • a bounded **volume** (`cad`) that presents the part as a real 3D object
///    the user rotates, scales and inspects in space.
///
/// SwiftUI lifecycle, visionOS 1.0+. Backend is the existing 3DBuildBot web API.
@main
struct ThreeDBuildBotApp: App {
    @State private var model = AppModel()

    var body: some Scene {
        WindowGroup(id: "main") {
            HomeView()
                .environment(model)
                .tint(.brand)
        }
        .defaultSize(width: 1040, height: 720)

        WindowGroup(id: "cad") {
            CADVolumeView()
                .environment(model)
        }
        .windowStyle(.volumetric)
        .defaultSize(width: 0.8, height: 0.8, depth: 0.8, in: .meters)
    }
}
