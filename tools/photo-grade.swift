// photo-grade.swift (macOS): crops a card photo for CT Ripz.
// Build: swiftc -O tools/photo-grade.swift -o /tmp/photo-grade
// Use:   /tmp/photo-grade <in> public/art/<theme>_<index>.jpg [fx fy zoom]
// Crops the largest 5:7 window centred on (fx, fy) (0..1 of the image, default 0.5 0.45), zoomed in by
// `zoom`, scales it to 360x504 and writes a JPEG. Per-card crops are kept in design/art-sources/<theme>-crops.txt.
// The colour grade is applied to every card in CSS (vault.css); GRADE=1 bakes the old grade in instead.
import Foundation
import CoreImage
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let a = CommandLine.arguments
let fx = a.count > 3 ? Double(a[3])! : 0.5
let fy = a.count > 4 ? Double(a[4])! : 0.45
let zoom = a.count > 5 ? Double(a[5])! : 1.0
guard let src = CIImage(contentsOf: URL(fileURLWithPath: a[1]), options: [.applyOrientationProperty: true]) else { print("cannot read", a[1]); exit(1) }
let e = src.extent
var cw = e.width, ch = e.width * 7 / 5
if ch > e.height { ch = e.height; cw = ch * 5 / 7 }
cw /= zoom; ch /= zoom
// CoreImage's origin is bottom-left, so fy (from the top) is flipped
var x = e.minX + e.width * fx - cw / 2, y = e.minY + e.height * (1 - fy) - ch / 2
x = max(e.minX, min(x, e.maxX - cw)); y = max(e.minY, min(y, e.maxY - ch))
var img = src.cropped(to: CGRect(x: x, y: y, width: cw, height: ch)).transformed(by: CGAffineTransform(translationX: -x, y: -y))
let s = 504.0 / ch
img = img.applyingFilter("CILanczosScaleTransform", parameters: [kCIInputScaleKey: s, kCIInputAspectRatioKey: (360.0 / 504.0) / (cw * s / 504.0)])
// GRADE=1 bakes the colour grade in; by default the game applies one grade to every card in CSS
if ProcessInfo.processInfo.environment["GRADE"] == "1" {
img = img.applyingFilter("CIColorControls", parameters: [kCIInputSaturationKey: 0.82, kCIInputContrastKey: 1.06, kCIInputBrightnessKey: -0.01])
img = img.applyingFilter("CITemperatureAndTint", parameters: ["inputNeutral": CIVector(x: 6500, y: 0), "inputTargetNeutral": CIVector(x: 5900, y: 0)])
img = img.applyingFilter("CIVignette", parameters: [kCIInputIntensityKey: 0.55, kCIInputRadiusKey: 1.4])
}
img = img.cropped(to: CGRect(x: 0, y: 0, width: 360, height: 504))
let ctx = CIContext()
guard let cg = ctx.createCGImage(img, from: CGRect(x: 0, y: 0, width: 360, height: 504)) else { print("render failed"); exit(1) }
let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: a[2]) as CFURL, UTType.jpeg.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dest, cg, [kCGImageDestinationLossyCompressionQuality: 0.62] as CFDictionary)
CGImageDestinationFinalize(dest)
