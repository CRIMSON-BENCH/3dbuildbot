// Procedurally builds a machined "motor-mount bracket" assembly and exports USDZ.
// Run: swift gen_usdz.swift <output.usdz>
import Foundation
import ModelIO
import SceneKit
import SceneKit.ModelIO

func mesh(_ node: SCNNode) -> MDLMesh? {
    guard let g = node.geometry else { return nil }
    let m = MDLMesh(scnGeometry: g)
    return m
}

let args = CommandLine.arguments
let outPath = args.count > 1 ? args[1] : "SampleCAD.usdc"

// Build the assembly in SceneKit (easy CSG-free composition), bake transforms, export via Model I/O.
let scene = SCNScene()
let root = SCNNode()
scene.rootNode.addChildNode(root)

// Brushed-aluminum PBR material
func aluminum() -> SCNMaterial {
    let mat = SCNMaterial()
    mat.lightingModel = .physicallyBased
    mat.diffuse.contents = NSColor(calibratedRed: 0.72, green: 0.74, blue: 0.78, alpha: 1)
    mat.metalness.contents = 1.0
    mat.roughness.contents = 0.35
    return mat
}
func anodized() -> SCNMaterial {
    let mat = SCNMaterial()
    mat.lightingModel = .physicallyBased
    mat.diffuse.contents = NSColor(calibratedRed: 0.11, green: 0.42, blue: 0.95, alpha: 1)
    mat.metalness.contents = 0.9
    mat.roughness.contents = 0.4
    return mat
}

// Base plate (120 x 10 x 90 mm) — scaled to meters/10 for a tabletop-size volume
let s: CGFloat = 0.001 // mm -> m
func add(_ geo: SCNGeometry, _ mat: SCNMaterial, x: CGFloat, y: CGFloat, z: CGFloat,
         rx: CGFloat = 0, ry: CGFloat = 0, rz: CGFloat = 0) {
    geo.materials = [mat]
    let n = SCNNode(geometry: geo)
    n.position = SCNVector3(x, y, z)
    n.eulerAngles = SCNVector3(rx, ry, rz)
    root.addChildNode(n)
}

// Base plate
add(SCNBox(width: 120*s, height: 10*s, length: 90*s, chamferRadius: 2*s), aluminum(), x: 0, y: 0, z: 0)

// Central raised boss (cylinder) + top shaft (stepped)
add(SCNCylinder(radius: 26*s, height: 28*s), aluminum(), x: 0, y: (10/2 + 28/2)*s, z: 0)
add(SCNCylinder(radius: 14*s, height: 30*s), anodized(), x: 0, y: (10/2 + 28 + 30/2)*s, z: 0)

// Four corner mounting pads (short cylinders near plate corners) — read as bolt bosses
for (dx, dz) in [(48.0,33.0),(-48.0,33.0),(48.0,-33.0),(-48.0,-33.0)] {
    add(SCNCylinder(radius: 8*s, height: 12*s), aluminum(),
        x: CGFloat(dx)*s, y: (10/2 + 12/2)*s, z: CGFloat(dz)*s)
}

// Two angled gusset ribs connecting boss to plate
add(SCNBox(width: 6*s, height: 34*s, length: 44*s, chamferRadius: 1*s), aluminum(),
    x: 30*s, y: (10/2 + 17)*s, z: 0, rx: 0, ry: 0, rz: -0.35)
add(SCNBox(width: 6*s, height: 34*s, length: 44*s, chamferRadius: 1*s), aluminum(),
    x: -30*s, y: (10/2 + 17)*s, z: 0, rx: 0, ry: 0, rz: 0.35)

// Flatten to a single MDLAsset for export
let asset = MDLAsset()
scene.rootNode.enumerateChildNodes { node, _ in
    if let g = node.geometry {
        let m = MDLMesh(scnGeometry: g)
        // Apply the node's world transform
        let t = node.worldTransform
        let obj = MDLObject()
        _ = obj
        m.transform = MDLTransform(matrix: simd_float4x4(
            SIMD4<Float>(Float(t.m11), Float(t.m12), Float(t.m13), Float(t.m14)),
            SIMD4<Float>(Float(t.m21), Float(t.m22), Float(t.m23), Float(t.m24)),
            SIMD4<Float>(Float(t.m31), Float(t.m32), Float(t.m33), Float(t.m34)),
            SIMD4<Float>(Float(t.m41), Float(t.m42), Float(t.m43), Float(t.m44))
        ))
        asset.add(m)
    }
}

let url = URL(fileURLWithPath: outPath)
do {
    try asset.export(to: url)
    print("Wrote \(outPath)  canExportUSDZ=\(MDLAsset.canExportFileExtension("usdc"))")
} catch {
    print("Export failed: \(error)")
    exit(1)
}
