// photo-fit.swift (macOS): frames a wide card photo (a car) so the whole subject shows on a portrait card.
// Build: swiftc -O tools/photo-fit.swift -o /tmp/photo-fit
// Use:   /tmp/photo-fit <in> public/art/<theme>_<index>.jpg cx cy wf
//   cx, cy: centre of the subject, as fractions of the photo (0..1, from the top-left).
//   wf:     width of the window, as a fraction of the photo's width (0.2..1.25). The subject should fill
//           about 90% of the window's width, with a small margin on both sides and no part cut off. Above 1
//           the window is wider than the photo: for a photo whose car runs edge to edge, the photo is
//           drawn narrower than the card and its side edges fade into the backdrop too.
// Output (360x504 JPEG): a window of the photo, 360px wide and up to 300px tall (shorter when the photo
// is too wide for 6:5), centred at y=290 so the subject sits just below the card's name band. Above and below it, the window's own top and bottom rows,
// stretched and blurred, fade into it over 36px, so the card stays full-bleed with no hard bars.
// Per-card values are kept in design/art-sources/<theme>-fit.txt.
import Foundation
import CoreImage
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let W = 360.0, H = 504.0, MAXH = 300.0, MID = 290.0, FEATHER = 36.0
let a = CommandLine.arguments
guard a.count == 6, let cx = Double(a[3]), let cy = Double(a[4]), let wf = Double(a[5]) else {
  print("usage: photo-fit <in> <out.jpg> cx cy wf"); exit(2)
}
guard let src = CIImage(contentsOf: URL(fileURLWithPath: a[1]), options: [.applyOrientationProperty: true]) else { print("cannot read", a[1]); exit(1) }
let e = src.extent.integral
let p = src.transformed(by: CGAffineTransform(translationX: -e.minX, y: -e.minY))
let pw = e.width, ph = e.height

// Window on the photo: width wf*pw, up to 6:5; a photo too short for 6:5 gives a shorter window instead
// of a narrower one, so the subject is never cut at the sides.
let ww = max(0.2, min(wf, 1.25)) * pw
let wh = min(ww * MAXH / W, ph), WH = (W * wh / ww).rounded(), TOP = (MID - WH / 2).rounded()
var x = pw * cx - ww / 2, y = ph * (1 - cy) - wh / 2   // CoreImage origin is bottom-left
// sideways the window may hang past the photo's edge by up to 12% of its width (for a car that touches it)
let over = 0.12 * ww
x = ww <= pw ? max(-over, min(x, pw - ww + over)) : max(pw - ww - over, min(x, over)); y = max(0, min(y, ph - wh))
let s = W / ww
// the photo's left and right edges on the card (inside it only when wf > 1)
let px0 = max(0, (-x * s).rounded()), px1 = min(W, ((pw - x) * s).rounded())
// window placed so its top edge is TOP px from the card's top (CI y from bottom: H - TOP - WH)
let win = p.transformed(by: CGAffineTransform(translationX: -x, y: -y))
  .transformed(by: CGAffineTransform(scaleX: s, y: s))
  .transformed(by: CGAffineTransform(translationX: 0, y: H - TOP - WH))
  .cropped(to: CGRect(x: px0, y: H - TOP - WH, width: px1 - px0, height: WH))

// Backdrop: a smooth studio gradient in the photo's own colours: the average of the window's top strip
// above it (darkening toward the card's top, under the name) and of its bottom strip below it.
let ctx = CIContext()
func average(_ r: CGRect) -> CIColor {
  var px = [UInt8](repeating: 0, count: 4)
  let avg = win.applyingFilter("CIAreaAverage", parameters: [kCIInputExtentKey: CIVector(cgRect: r)])
  ctx.render(avg, toBitmap: &px, rowBytes: 4, bounds: CGRect(x: 0, y: 0, width: 1, height: 1), format: .RGBA8, colorSpace: CGColorSpaceCreateDeviceRGB())
  return CIColor(red: CGFloat(px[0]) / 255, green: CGFloat(px[1]) / 255, blue: CGFloat(px[2]) / 255)
}
func shade(_ c: CIColor, _ k: CGFloat) -> CIColor { CIColor(red: c.red * k, green: c.green * k, blue: c.blue * k) }
let lo = (H - TOP - WH).rounded(), hi = (H - TOP).rounded()
let topC = average(CGRect(x: px0, y: hi - 24, width: px1 - px0, height: 24))
let botC = average(CGRect(x: px0, y: lo, width: px1 - px0, height: 24))
let sky = CIFilter(name: "CILinearGradient", parameters: [
  "inputPoint0": CIVector(x: 0, y: H), "inputColor0": shade(topC, 0.55),
  "inputPoint1": CIVector(x: 0, y: hi), "inputColor1": topC])!.outputImage!
let ground = CIFilter(name: "CILinearGradient", parameters: [
  "inputPoint0": CIVector(x: 0, y: lo), "inputColor0": botC,
  "inputPoint1": CIVector(x: 0, y: 0), "inputColor1": shade(botC, 0.6)])!.outputImage!
let split = CIFilter(name: "CILinearGradient", parameters: [
  "inputPoint0": CIVector(x: 0, y: (lo + hi) / 2 - 1), "inputColor0": CIColor.black,
  "inputPoint1": CIVector(x: 0, y: (lo + hi) / 2 + 1), "inputColor1": CIColor.white])!.outputImage!
var back = sky.applyingFilter("CIBlendWithMask", parameters: [kCIInputBackgroundImageKey: ground, kCIInputMaskImageKey: split])
  .cropped(to: CGRect(x: 0, y: 0, width: W, height: H))
// Beside a photo narrower than the card, its own side columns are stretched out and blurred across the
// window's rows, so its side edges melt into the card instead of showing as a box.
if px0 > 0 || px1 < W {
  let sides = win.clampedToExtent().applyingGaussianBlur(sigma: 10)
    .cropped(to: CGRect(x: 0, y: lo, width: W, height: hi - lo))
  let rows = CIFilter(name: "CILinearGradient", parameters: [
    "inputPoint0": CIVector(x: 0, y: lo), "inputColor0": CIColor.black,
    "inputPoint1": CIVector(x: 0, y: lo + FEATHER), "inputColor1": CIColor.white])!.outputImage!
    .applyingFilter("CIMinimumCompositing", parameters: [kCIInputBackgroundImageKey: CIFilter(name: "CILinearGradient", parameters: [
      "inputPoint0": CIVector(x: 0, y: hi), "inputColor0": CIColor.black,
      "inputPoint1": CIVector(x: 0, y: hi - FEATHER), "inputColor1": CIColor.white])!.outputImage!])
    .cropped(to: CGRect(x: 0, y: 0, width: W, height: H))
  back = sides.applyingFilter("CIBlendWithMask", parameters: [kCIInputBackgroundImageKey: back, kCIInputMaskImageKey: rows])
    .cropped(to: CGRect(x: 0, y: 0, width: W, height: H))
}

// Mask: white inside the window, fading to black over FEATHER px at its top and bottom edges,
let up = CIFilter(name: "CILinearGradient", parameters: [
  "inputPoint0": CIVector(x: 0, y: lo), "inputColor0": CIColor.black,
  "inputPoint1": CIVector(x: 0, y: lo + FEATHER), "inputColor1": CIColor.white])!.outputImage!
let down = CIFilter(name: "CILinearGradient", parameters: [
  "inputPoint0": CIVector(x: 0, y: hi), "inputColor0": CIColor.black,
  "inputPoint1": CIVector(x: 0, y: hi - FEATHER), "inputColor1": CIColor.white])!.outputImage!
var mask = up.applyingFilter("CIMinimumCompositing", parameters: [kCIInputBackgroundImageKey: down])
// and over SIDE px at the photo's left and right edges when they fall inside the card
let SIDE = 14.0
if px0 > 0 {
  mask = mask.applyingFilter("CIMinimumCompositing", parameters: [kCIInputBackgroundImageKey: CIFilter(name: "CILinearGradient", parameters: [
    "inputPoint0": CIVector(x: px0, y: 0), "inputColor0": CIColor.black,
    "inputPoint1": CIVector(x: px0 + SIDE, y: 0), "inputColor1": CIColor.white])!.outputImage!])
}
if px1 < W {
  mask = mask.applyingFilter("CIMinimumCompositing", parameters: [kCIInputBackgroundImageKey: CIFilter(name: "CILinearGradient", parameters: [
    "inputPoint0": CIVector(x: px1, y: 0), "inputColor0": CIColor.black,
    "inputPoint1": CIVector(x: px1 - SIDE, y: 0), "inputColor1": CIColor.white])!.outputImage!])
}
mask = mask.cropped(to: CGRect(x: 0, y: 0, width: W, height: H))

let img = win.applyingFilter("CIBlendWithMask", parameters: [kCIInputBackgroundImageKey: back, kCIInputMaskImageKey: mask])
  .cropped(to: CGRect(x: 0, y: 0, width: W, height: H))
guard let cg = ctx.createCGImage(img, from: CGRect(x: 0, y: 0, width: W, height: H)) else { print("render failed"); exit(1) }
let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: a[2]) as CFURL, UTType.jpeg.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dest, cg, [kCGImageDestinationLossyCompressionQuality: 0.62] as CFDictionary)
CGImageDestinationFinalize(dest)
