// Finds where the face is in each photo and writes a square crop around it. Detection only: nobody is identified.
// usage: crop list.tsv size quality type   (each line: input <tab> output). Prints one result per line.
import Foundation
import Vision
import ImageIO
import CoreGraphics
let a = CommandLine.arguments, size = Int(a[2])!, quality = Double(a[3])!, type = a[4] as CFString
let lines = try! String(contentsOfFile: a[1], encoding: .utf8).split(separator: "\n").map { $0.split(separator: "\t").map(String.init) }
var out = [String](repeating: "", count: lines.count)
let lock = NSLock(), gate = DispatchSemaphore(value: 2), group = DispatchGroup()
func work(_ inp: String, _ dst: String) -> String {
  guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: inp) as CFURL, nil), let img = CGImageSourceCreateImageAtIndex(s, 0, nil) else { return "unreadable" }
  let W = Double(img.width), H = Double(img.height), req = VNDetectFaceRectanglesRequest()
  do { try VNImageRequestHandler(cgImage: img, options: [:]).perform([req]) } catch { return "error" }
  let f = (req.results ?? []).filter { $0.confidence > 0.6 }.map { CGRect(x: $0.boundingBox.minX * W, y: (1 - $0.boundingBox.maxY) * H, width: $0.boundingBox.width * W, height: $0.boundingBox.height * H) }.sorted { $0.height > $1.height }
  guard let m = f.first else { return "noface" }
  if f.count > 1, f[1].height > m.height * 0.62 { return "several" }
  if m.height < 26 { return "small" }
  // Room for hair above and the collar below, kept inside the picture
  let side = min(min(W, H), m.height * 1.95)
  let x = min(max(0, m.midX - side / 2), W - side), y = min(max(0, m.midY - side * 0.5), H - side)
  guard let cut = img.cropping(to: CGRect(x: x, y: y, width: side, height: side).integral), let c = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return "error" }
  c.interpolationQuality = .high
  c.setFillColor(CGColor(red: 0.2, green: 0.27, blue: 0.39, alpha: 1)); c.fill(CGRect(x: 0, y: 0, width: size, height: size))
  c.draw(cut, in: CGRect(x: 0, y: 0, width: size, height: size))
  guard let r = c.makeImage(), let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: dst) as CFURL, type, 1, nil) else { return "error" }
  CGImageDestinationAddImage(d, r, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
  return CGImageDestinationFinalize(d) ? "ok " + String(Int(m.height)) : "error"
}
for (i, l) in lines.enumerated() { gate.wait(); DispatchQueue.global().async(group: group) { let r = autoreleasepool { work(l[0], l[1]) }; lock.lock(); out[i] = r; lock.unlock(); gate.signal() } }
group.wait()
for (i, l) in lines.enumerated() { print(l[0] + "\t" + out[i]) }
