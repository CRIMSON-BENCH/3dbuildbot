import SwiftUI
import RealityKit

/// The "CAD in space" hero: the part rendered as a real 3D object inside a
/// bounded volume the user can rotate (drag), scale (pinch) and inspect from any
/// angle. Runs on visionOS 1.0 using RealityKit + view-level spatial gestures.
struct CADVolumeView: View {
    @Environment(AppModel.self) private var model

    // Committed + live manipulation state.
    @State private var yaw: Double = 0.4
    @State private var pitch: Double = -0.25
    @State private var committedYaw: Double = 0.4
    @State private var committedPitch: Double = -0.25
    @State private var zoom: Double = 1.0
    @State private var committedZoom: Double = 1.0

    @State private var box = EntityBox()
    @State private var loadFailed = false

    var body: some View {
        @Bindable var model = model
        TimelineView(.animation(minimumInterval: 1.0 / 60.0, paused: !model.autoSpin)) { timeline in
            RealityView { content in
                let root = Entity()
                box.root = root
                content.add(root)
                // visionOS lights the shared/volumetric space with system image-based
                // lighting, so the metallic PBR material reads well without a custom light.

                if let url = Bundle.main.url(forResource: "SampleCAD", withExtension: "usdz"),
                   let entity = try? await Entity(contentsOf: url) {
                    normalize(entity)
                    applyMachinedMaterial(to: entity)
                    root.addChild(entity)
                } else {
                    root.addChild(fallbackPart())
                    loadFailed = true
                }
            } update: { _ in
                guard let root = box.root else { return }
                let spin = model.autoSpin
                    ? timeline.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 24) / 24 * (2 * .pi)
                    : 0
                let yawQ = simd_quatf(angle: Float(yaw + spin), axis: [0, 1, 0])
                let pitchQ = simd_quatf(angle: Float(pitch), axis: [1, 0, 0])
                root.orientation = pitchQ * yawQ
                root.scale = SIMD3<Float>(repeating: Float(zoom))
            }
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { v in
                        yaw = committedYaw + Double(v.translation.width) * 0.012
                        pitch = max(-1.3, min(1.3, committedPitch + Double(v.translation.height) * 0.012))
                    }
                    .onEnded { _ in
                        committedYaw = yaw
                        committedPitch = pitch
                    }
            )
            .simultaneousGesture(
                MagnifyGesture()
                    .onChanged { v in zoom = min(3.0, max(0.3, committedZoom * v.magnification)) }
                    .onEnded { _ in committedZoom = zoom }
            )
        }
        .ornament(attachmentAnchor: .scene(.bottom)) {
            controls(model: model)
        }
    }

    @ViewBuilder
    private func controls(model: AppModel) -> some View {
        @Bindable var model = model
        HStack(spacing: 14) {
            Toggle(isOn: $model.autoSpin) {
                Label("Spin", systemImage: "arrow.trianglehead.2.clockwise.rotate.90")
            }
            .toggleStyle(.button)

            Button {
                yaw = 0.4; pitch = -0.25; zoom = 1.0
                committedYaw = 0.4; committedPitch = -0.25; committedZoom = 1.0
            } label: {
                Label("Reset view", systemImage: "arrow.counterclockwise")
            }

            Divider().frame(height: 20)

            Text(model.selectedPart.name)
                .font(.headline)
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 10)
        .glassBackgroundEffect()
    }

    // MARK: - Model prep

    /// Center the part at the origin and scale it to fill ~0.45 m of the volume.
    private func normalize(_ entity: Entity) {
        let bounds = entity.visualBounds(relativeTo: nil)
        let extents = bounds.extents
        let maxDim = max(extents.x, max(extents.y, extents.z))
        let target: Float = 0.45
        let s = maxDim > 0 ? target / maxDim : 1
        entity.scale = SIMD3<Float>(repeating: s)
        entity.position = -bounds.center * s
    }

    /// Give the imported geometry a clean brushed-aluminium PBR look (the exported
    /// USDZ carries geometry only) and a grounding shadow so it sits in space.
    private func applyMachinedMaterial(to entity: Entity) {
        if let me = entity as? ModelEntity, var comp = me.model {
            var mat = PhysicallyBasedMaterial()
            mat.baseColor = .init(tint: UIColor(white: 0.80, alpha: 1.0))
            mat.metallic = 1.0
            mat.roughness = 0.34
            comp.materials = comp.materials.map { _ in mat }
            me.model = comp
            me.components.set(GroundingShadowComponent(castsShadow: true))
        }
        for child in entity.children { applyMachinedMaterial(to: child) }
    }

    /// Procedural fallback if the bundled model is missing (keeps the demo alive).
    private func fallbackPart() -> Entity {
        let mesh = MeshResource.generateBox(size: [0.3, 0.1, 0.22], cornerRadius: 0.01)
        var mat = PhysicallyBasedMaterial()
        mat.baseColor = .init(tint: UIColor(white: 0.8, alpha: 1))
        mat.metallic = 1.0
        mat.roughness = 0.34
        let e = ModelEntity(mesh: mesh, materials: [mat])
        e.components.set(GroundingShadowComponent(castsShadow: true))
        return e
    }
}

/// Reference holder so the RealityView closures can share the root entity.
@MainActor
final class EntityBox {
    var root: Entity?
}
