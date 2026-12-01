import AVFoundation
import ExpoModulesCore

// iOS implementation (AVFoundation). Written for parity with Android; not yet tested on device.
public class DayreelVideoModule: Module {
  public func definition() -> ModuleDefinition {
    Name("DayreelVideo")

    AsyncFunction("trimVideo") { (inputUri: String, startMs: Double, durationMs: Double, outputPath: String, promise: Promise) in
      let asset = AVURLAsset(url: Self.url(inputUri))
      let start = CMTime(value: CMTimeValue(startMs), timescale: 1000)
      let duration = CMTime(value: CMTimeValue(max(durationMs, 100)), timescale: 1000)
      let composition = AVMutableComposition()
      guard let src = asset.tracks(withMediaType: .video).first,
            let dst = composition.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid) else {
        promise.reject("E_TRIM", "No video track")
        return
      }
      do {
        try dst.insertTimeRange(CMTimeRange(start: start, duration: duration), of: src, at: .zero)
        dst.preferredTransform = src.preferredTransform
      } catch {
        promise.reject("E_TRIM", error.localizedDescription)
        return
      }
      Self.export(composition, videoComposition: nil, preset: AVAssetExportPreset1920x1080, to: outputPath, promise: promise)
    }

    // iOS: clips, size and pace are applied. Filters, text and music are Android-only for now.
    AsyncFunction("composeMontage") { (specJson: String, outputPath: String, promise: Promise) in
      guard let data = specJson.data(using: .utf8),
            let spec = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
            let clips = spec["clips"] as? [[String: Any]] else {
        promise.reject("E_MONTAGE", "Invalid montage spec")
        return
      }
      let inputPaths = clips.compactMap { $0["path"] as? String }
      let clipMs = (spec["clipMs"] as? Double) ?? 1000
      let width = (spec["width"] as? Int) ?? 1080
      let height = (spec["height"] as? Int) ?? 1920
      let composition = AVMutableComposition()
      guard let track = composition.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid) else {
        promise.reject("E_MONTAGE", "Could not create track")
        return
      }
      let renderSize = CGSize(width: width, height: height)
      let layer = AVMutableVideoCompositionLayerInstruction(assetTrack: track)
      var cursor = CMTime.zero
      for path in inputPaths {
        let asset = AVURLAsset(url: Self.url(path))
        guard let src = asset.tracks(withMediaType: .video).first else { continue }
        let length = CMTimeMinimum(CMTime(value: CMTimeValue(clipMs), timescale: 1000), asset.duration)
        do {
          try track.insertTimeRange(CMTimeRange(start: .zero, duration: length), of: src, at: cursor)
        } catch { continue }
        // Aspect-fill each clip into the render size, respecting its orientation.
        let natural = src.naturalSize.applying(src.preferredTransform)
        let size = CGSize(width: abs(natural.width), height: abs(natural.height))
        let scale = max(renderSize.width / size.width, renderSize.height / size.height)
        var t = src.preferredTransform
        let rect = CGRect(origin: .zero, size: src.naturalSize).applying(src.preferredTransform)
        t = t.concatenating(CGAffineTransform(translationX: -rect.origin.x, y: -rect.origin.y))
        t = t.concatenating(CGAffineTransform(scaleX: scale, y: scale))
        t = t.concatenating(CGAffineTransform(translationX: (renderSize.width - size.width * scale) / 2,
                                              y: (renderSize.height - size.height * scale) / 2))
        layer.setTransform(t, at: cursor)
        cursor = CMTimeAdd(cursor, length)
      }
      if cursor == .zero {
        promise.reject("E_EMPTY", "No clips to combine")
        return
      }
      let instruction = AVMutableVideoCompositionInstruction()
      instruction.timeRange = CMTimeRange(start: .zero, duration: cursor)
      instruction.layerInstructions = [layer]
      let videoComposition = AVMutableVideoComposition()
      videoComposition.renderSize = renderSize
      videoComposition.frameDuration = CMTime(value: 1, timescale: 30)
      videoComposition.instructions = [instruction]
      Self.export(composition, videoComposition: videoComposition, preset: AVAssetExportPresetHighestQuality, to: outputPath, promise: promise)
    }
  }

  private static func url(_ path: String) -> URL {
    if path.hasPrefix("file://") { return URL(string: path)! }
    return URL(fileURLWithPath: path)
  }

  private static func export(_ asset: AVAsset, videoComposition: AVVideoComposition?, preset: String, to outputPath: String, promise: Promise) {
    let out = URL(fileURLWithPath: outputPath)
    try? FileManager.default.createDirectory(at: out.deletingLastPathComponent(), withIntermediateDirectories: true)
    try? FileManager.default.removeItem(at: out)
    guard let session = AVAssetExportSession(asset: asset, presetName: preset) else {
      promise.reject("E_EXPORT", "Could not create export session")
      return
    }
    session.outputURL = out
    session.outputFileType = .mp4
    session.videoComposition = videoComposition
    session.exportAsynchronously {
      if session.status == .completed {
        promise.resolve(outputPath)
      } else {
        promise.reject("E_EXPORT", session.error?.localizedDescription ?? "Video export failed")
      }
    }
  }
}
