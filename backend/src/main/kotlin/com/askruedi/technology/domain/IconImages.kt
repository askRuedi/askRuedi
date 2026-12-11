package com.askruedi.technology.domain

import com.askruedi.core.web.RuediException
import java.awt.RenderingHints
import java.awt.image.BufferedImage
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import javax.imageio.ImageIO

/** A picture as Ruedi keeps it: always a PNG it has drawn itself. */
class NormalizedImage(val png: ByteArray, val width: Int, val height: Int)

/**
 * Turns an uploaded picture into the one Ruedi stores. Nothing of the upload is kept as it came:
 * the picture is decoded and drawn again, at most [MAX_SIDE] pixels on its longer side, as a PNG.
 * That drops metadata, anything hidden after the picture, and every format trick.
 *
 * What it is, is read from its first bytes, never from what the caller says. Only PNG and JPEG are
 * decoded. SVG is refused here whatever it holds: it is markup that can carry scripts and outside
 * references, and the server has no drawing engine for it that is safe to trust; the app draws an
 * SVG (or a WebP) to a PNG in the browser's own image sandbox and sends that.
 */
object IconImages {
    const val MAX_BYTES = 2 * 1024 * 1024
    const val MAX_DIMENSION = 4096
    const val MAX_SIDE = 512

    private val PNG = byteArrayOf(0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)
    private val JPEG = byteArrayOf(0xFF.toByte(), 0xD8.toByte(), 0xFF.toByte())

    fun normalize(bytes: ByteArray): NormalizedImage {
        if (bytes.isEmpty()) refuse("is empty")
        if (bytes.size > MAX_BYTES) refuse("is larger than 2 MiB")
        val format = when {
            bytes.startsWith(PNG) -> "png"
            bytes.startsWith(JPEG) -> "jpeg"
            else -> refuse("is not a PNG or JPEG picture. An SVG or WebP picture has to be converted to PNG first; the app does that when you choose one")
        }
        if (format == "png" && animated(bytes)) refuse("is an animated picture; an icon is a single still picture")

        val reader = ImageIO.getImageReadersByFormatName(format).next()
        val picture: BufferedImage = try {
            ImageIO.createImageInputStream(ByteArrayInputStream(bytes)).use { input ->
                reader.setInput(input, true, true)
                // The size is in the header: a picture that would be huge once unpacked is refused before it is.
                val width = reader.getWidth(0)
                val height = reader.getHeight(0)
                if (width < 1 || height < 1) refuse("has no size")
                if (width > MAX_DIMENSION || height > MAX_DIMENSION) refuse("is larger than $MAX_DIMENSION × $MAX_DIMENSION pixels")
                reader.read(0)
            }
        } catch (e: RuediException) {
            throw e
        } catch (e: Exception) {
            refuse("could not be read as a $format picture")
        } catch (e: OutOfMemoryError) {
            refuse("is too large to read")
        } finally {
            reader.dispose()
        }

        val scale = minOf(1.0, MAX_SIDE.toDouble() / maxOf(picture.width, picture.height))
        val width = maxOf(1, Math.round(picture.width * scale).toInt())
        val height = maxOf(1, Math.round(picture.height * scale).toInt())
        val drawn = BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB)
        drawn.createGraphics().apply {
            setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC)
            setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY)
            drawImage(picture, 0, 0, width, height, null)
            dispose()
        }
        val out = ByteArrayOutputStream()
        ImageIO.write(drawn, "png", out)
        return NormalizedImage(out.toByteArray(), width, height)
    }

    /** An animated PNG says so in an `acTL` chunk before its first picture data. */
    private fun animated(png: ByteArray): Boolean {
        val text = String(png, Charsets.ISO_8859_1)
        val control = text.indexOf("acTL")
        val data = text.indexOf("IDAT")
        return control >= 0 && (data < 0 || control < data)
    }

    private fun ByteArray.startsWith(prefix: ByteArray) = size >= prefix.size && prefix.indices.all { this[it] == prefix[it] }

    private fun refuse(why: String): Nothing = throw RuediException.invalid("file", why)

    init {
        // Decode in memory: no temporary files of an upload on disk.
        ImageIO.setUseCache(false)
    }
}
