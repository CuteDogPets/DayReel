package expo.modules.dayreelvideo

import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.text.SpannableString
import android.text.Spanned
import android.text.TextPaint
import android.text.style.BackgroundColorSpan
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import android.text.style.StyleSpan
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.Effect
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.Brightness
import androidx.media3.effect.Contrast
import androidx.media3.effect.HslAdjustment
import androidx.media3.effect.OverlayEffect
import androidx.media3.effect.Presentation
import androidx.media3.effect.RgbAdjustment
import androidx.media3.effect.RgbFilter
import androidx.media3.effect.StaticOverlaySettings
import androidx.media3.effect.TextOverlay
import androidx.media3.effect.TextureOverlay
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
import org.json.JSONObject
import java.io.File
import kotlin.math.abs
import kotlin.math.min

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

    /**
     * Builds a montage from a JSON spec:
     * { clips: [{path, date, caption}], clipMs, width, height,
     *   filter: {grayscale, brightness, contrast, saturation, warmth},
     *   text: {title, titleClips, dateStamp, captions}, musicPath }
     */
    AsyncFunction("composeMontage") { specJson: String, outputPath: String, promise: Promise ->
      try {
        val spec = JSONObject(specJson)
        val clips = spec.getJSONArray("clips")
        if (clips.length() == 0) {
          promise.reject("E_EMPTY", "No clips to combine", null)
          return@AsyncFunction
        }
        val width = spec.getInt("width")
        val height = spec.getInt("height")
        val clipMs = spec.optLong("clipMs", 1000L).coerceAtLeast(100L)
        val filter = spec.optJSONObject("filter") ?: JSONObject()
        val text = spec.optJSONObject("text") ?: JSONObject()
        val title = text.optString("title", "").trim()
        val showDate = text.optBoolean("dateStamp", false)
        val showCaptions = text.optBoolean("captions", false)
        val titleClips = text.optInt("titleClips", 1).coerceAtLeast(1)

        val colorEffects = buildColorEffects(filter)
        val textScale = min(width, height) / 1080f

        val items = (0 until clips.length()).map { i ->
          val clip = clips.getJSONObject(i)
          val mediaItem = MediaItem.Builder()
            .setUri(toUri(clip.getString("path")))
            .setClippingConfiguration(
              MediaItem.ClippingConfiguration.Builder()
                .setStartPositionMs(0L)
                .setEndPositionMs(clipMs)
                .build()
            )
            .build()

          val overlays = mutableListOf<TextureOverlay>()
          if (showDate) {
            val stamp = clip.optString("stamp", "")
            if (stamp.isNotEmpty()) {
              overlays.add(textOverlay(stamp, 0.42f * textScale, width, -0.9f, 0.92f, -1f, 1f, bold = true))
            }
          }
          if (showCaptions) {
            val caption = clip.optString("caption", "").trim()
            if (caption.isNotEmpty()) {
              overlays.add(textOverlay(caption, 0.52f * textScale, width, 0f, -0.86f, 0f, -1f, bold = true))
            }
          }
          if (title.isNotEmpty() && i < titleClips) {
            overlays.add(textOverlay(title, 1.0f * textScale, width, 0f, 0f, 0f, 0f, bold = true))
          }

          val videoEffects = mutableListOf<Effect>(Presentation.createForWidthAndHeight(width, height, Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP))
          videoEffects.addAll(colorEffects)
          if (overlays.isNotEmpty()) videoEffects.add(OverlayEffect(overlays))

          EditedMediaItem.Builder(mediaItem)
            .setRemoveAudio(true)
            .setEffects(Effects(listOf<AudioProcessor>(), videoEffects))
            .build()
        }

        val sequences = mutableListOf(EditedMediaItemSequence.withVideoFrom(items))
        val musicPath = spec.optString("musicPath", "")
        if (musicPath.isNotEmpty()) {
          val music = EditedMediaItem.Builder(MediaItem.fromUri(toUri(musicPath))).build()
          sequences.add(
            EditedMediaItemSequence.Builder(setOf(C.TRACK_TYPE_AUDIO))
              .addItem(music)
              .setIsLooping(true)
              .build()
          )
        }
        export(Composition.Builder(sequences).build(), outputPath, promise)
      } catch (e: Throwable) {
        promise.reject("E_MONTAGE", e.message, e)
      }
    }.runOnQueue(Queues.MAIN)
  }

  private fun buildColorEffects(filter: JSONObject): List<Effect> {
    val effects = mutableListOf<Effect>()
    if (filter.optBoolean("grayscale", false)) effects.add(RgbFilter.createGrayscaleFilter())
    val warmth = filter.optDouble("warmth", 0.0).toFloat()
    if (abs(warmth) > 0.001f) {
      effects.add(
        RgbAdjustment.Builder()
          .setRedScale(1f + warmth)
          .setGreenScale(1f + warmth * 0.25f)
          .setBlueScale((1f - warmth).coerceAtLeast(0f))
          .build()
      )
    }
    val saturation = filter.optDouble("saturation", 0.0).toFloat().coerceIn(-100f, 100f)
    if (abs(saturation) > 0.5f) effects.add(HslAdjustment.Builder().adjustSaturation(saturation).build())
    val contrast = filter.optDouble("contrast", 0.0).toFloat().coerceIn(-0.95f, 0.95f)
    if (abs(contrast) > 0.001f) effects.add(Contrast(contrast))
    val brightness = filter.optDouble("brightness", 0.0).toFloat().coerceIn(-1f, 1f)
    if (abs(brightness) > 0.001f) effects.add(Brightness(brightness))
    return effects
  }

  /**
   * White bold label on a soft dark background. Positions are in normalized frame
   * coordinates (-1..1, y up): (frameX, frameY) on the video is matched to (anchorX, anchorY) on the label.
   */
  private fun textOverlay(
    raw: String,
    relativeSize: Float,
    frameWidth: Int,
    frameX: Float,
    frameY: Float,
    anchorX: Float,
    anchorY: Float,
    bold: Boolean,
  ): TextOverlay {
    val value = fitToWidth(" $raw ", relativeSize, frameWidth * 0.9f)
    val span = SpannableString(value)
    val flags = Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
    span.setSpan(RelativeSizeSpan(relativeSize), 0, value.length, flags)
    span.setSpan(ForegroundColorSpan(Color.WHITE), 0, value.length, flags)
    span.setSpan(BackgroundColorSpan(0x73000000), 0, value.length, flags)
    if (bold) span.setSpan(StyleSpan(Typeface.BOLD), 0, value.length, flags)
    val settings = StaticOverlaySettings.Builder()
      .setBackgroundFrameAnchor(frameX, frameY)
      .setOverlayFrameAnchor(anchorX, anchorY)
      .build()
    return TextOverlay.createStaticTextOverlay(span, settings)
  }

  /** TextOverlay draws a single line, so shorten long text with an ellipsis to fit the frame. */
  private fun fitToWidth(text: String, relativeSize: Float, maxWidth: Float): String {
    val paint = TextPaint().apply {
      textSize = TextOverlay.TEXT_SIZE_PIXELS * relativeSize
      typeface = Typeface.DEFAULT_BOLD
    }
    if (paint.measureText(text) <= maxWidth) return text
    var end = text.length
    while (end > 2 && paint.measureText(text.substring(0, end).trimEnd() + "… ") > maxWidth) end--
    return text.substring(0, end).trimEnd() + "… "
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
      .setAudioMimeType(MimeTypes.AUDIO_AAC)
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
