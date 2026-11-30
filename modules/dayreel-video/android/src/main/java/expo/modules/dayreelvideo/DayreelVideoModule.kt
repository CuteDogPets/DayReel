package expo.modules.dayreelvideo

import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.Effect
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.Presentation
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

@OptIn(UnstableApi::class)
class DayreelVideoModule : Module() {
  // Keep strong references while an export runs.
  private val running = mutableSetOf<Transformer>()

  override fun definition() = ModuleDefinition {
    Name("DayreelVideo")

    AsyncFunction("trimVideo") { inputUri: String, startMs: Double, durationMs: Double, outputPath: String, promise: Promise ->
      try {
        val start = startMs.toLong().coerceAtLeast(0L)
        val item = MediaItem.Builder()
          .setUri(toUri(inputUri))
          .setClippingConfiguration(
            MediaItem.ClippingConfiguration.Builder()
              .setStartPositionMs(start)
              .setEndPositionMs(start + durationMs.toLong().coerceAtLeast(100L))
              .build()
          )
          .build()
        // Cap the long side at 1920 to keep stored clips small.
        val edited = EditedMediaItem.Builder(item)
          .setRemoveAudio(true)
          .setEffects(Effects(listOf<AudioProcessor>(), listOf<Effect>(Presentation.createForShortSide(1080))))
          .build()
        val composition = Composition.Builder(EditedMediaItemSequence.withVideoFrom(listOf(edited))).build()
        export(composition, outputPath, promise)
      } catch (e: Throwable) {
        promise.reject("E_TRIM", e.message, e)
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("composeMontage") { inputPaths: List<String>, clipMs: Double, width: Int, height: Int, outputPath: String, promise: Promise ->
      try {
        if (inputPaths.isEmpty()) {
          promise.reject("E_EMPTY", "No clips to combine", null)
          return@AsyncFunction
        }
        val presentation = Presentation.createForWidthAndHeight(width, height, Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP)
        val items = inputPaths.map { path ->
          val mediaItem = MediaItem.Builder()
            .setUri(toUri(path))
            .setClippingConfiguration(
              MediaItem.ClippingConfiguration.Builder()
                .setStartPositionMs(0L)
                .setEndPositionMs(clipMs.toLong().coerceAtLeast(100L))
                .build()
            )
            .build()
          EditedMediaItem.Builder(mediaItem)
            .setRemoveAudio(true)
            .setEffects(Effects(listOf<AudioProcessor>(), listOf<Effect>(presentation)))
            .build()
        }
        val composition = Composition.Builder(EditedMediaItemSequence.withVideoFrom(items)).build()
        export(composition, outputPath, promise)
      } catch (e: Throwable) {
        promise.reject("E_MONTAGE", e.message, e)
      }
    }.runOnQueue(Queues.MAIN)
  }

  private fun toUri(path: String): Uri =
    if (path.startsWith("file://") || path.startsWith("content://")) Uri.parse(path) else Uri.fromFile(File(path))

  private fun export(composition: Composition, outputPath: String, promise: Promise) {
    val context = appContext.reactContext ?: run {
      promise.reject("E_CONTEXT", "React context unavailable", null)
      return
    }
    val outFile = File(outputPath)
    outFile.parentFile?.mkdirs()
    if (outFile.exists()) outFile.delete()

    lateinit var transformer: Transformer
    transformer = Transformer.Builder(context)
      .setVideoMimeType(MimeTypes.VIDEO_H264)
      .addListener(object : Transformer.Listener {
        override fun onCompleted(composition: Composition, exportResult: ExportResult) {
          running.remove(transformer)
          promise.resolve(outputPath)
        }

        override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) {
          running.remove(transformer)
          promise.reject("E_EXPORT", exportException.message ?: "Video export failed", exportException)
        }
      })
      .build()
    running.add(transformer)
    transformer.start(composition, outputPath)
  }
}
