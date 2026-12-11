package com.askruedi

import com.askruedi.core.web.RuediException
import com.askruedi.technology.domain.IconImages
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Color
import java.awt.image.BufferedImage
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import javax.imageio.ImageIO

/** Pictures for the upload tests, made here. */
object Pictures {
    fun image(width: Int, height: Int, type: Int = BufferedImage.TYPE_INT_ARGB, paint: Color? = Color(200, 30, 30)): BufferedImage =
        BufferedImage(width, height, type).also { image ->
            if (paint != null) image.createGraphics().apply { color = paint; fillRect(0, 0, width / 2, height); dispose() }
        }

    fun bytes(image: BufferedImage, format: String): ByteArray = ByteArrayOutputStream().also { ImageIO.write(image, format, it) }.toByteArray()
    fun png(width: Int = 64, height: Int = 64) = bytes(image(width, height), "png")
    fun jpeg(width: Int = 64, height: Int = 64) = bytes(image(width, height, BufferedImage.TYPE_INT_RGB), "jpeg")

    const val MALICIOUS_SVG = """<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>
<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(document.cookie)</script>
<image href="https://evil.example/track.png"/><foreignObject><iframe src="javascript:alert(1)"/></foreignObject><text>&xxe;</text></svg>"""
}

class IconImagesTest {

    private fun refused(bytes: ByteArray): String =
        assertThrows(RuediException::class.java) { IconImages.normalize(bytes) }.also {
            assertEquals(400, it.status)
            assertEquals("file", it.errors.single().field)
        }.detail

    private fun read(png: ByteArray): BufferedImage = ImageIO.read(ByteArrayInputStream(png))

    @Test
    fun `a png and a jpeg become a png of at most 512 pixels, drawn anew`() {
        val small = IconImages.normalize(Pictures.png(64, 48))
        assertEquals(64 to 48, small.width to small.height)
        assertEquals(64 to 48, read(small.png).let { it.width to it.height })

        val wide = IconImages.normalize(Pictures.png(2048, 1024))
        assertEquals(512 to 256, wide.width to wide.height)
        val tall = IconImages.normalize(Pictures.jpeg(300, 1200))
        assertEquals(128 to 512, tall.width to tall.height)
        // Whatever came in, a PNG goes out.
        assertEquals(listOf(0x89, 0x50, 0x4E, 0x47), tall.png.take(4).map { it.toInt() and 0xFF })
    }

    @Test
    fun `transparency is kept and nothing but the picture is`() {
        val original = Pictures.png(64, 64) + "<script>alert(1)</script> trailing bytes after the picture".toByteArray()
        val out = IconImages.normalize(original)
        val picture = read(out.png)
        assertEquals(0, picture.getRGB(60, 10) ushr 24, "the right half was transparent")
        assertEquals(255, picture.getRGB(4, 10) ushr 24)
        assertFalse(String(out.png, Charsets.ISO_8859_1).contains("script"))
    }

    @Test
    fun `svg and webp are refused, whatever they are called`() {
        assertTrue(refused(Pictures.MALICIOUS_SVG.toByteArray()).contains("not a PNG or JPEG"))
        assertTrue(refused("<svg xmlns=\"http://www.w3.org/2000/svg\"/>".toByteArray()).contains("SVG"))
        assertTrue(refused("RIFF\u0000\u0000\u0000\u0000WEBPVP8 ".toByteArray(Charsets.ISO_8859_1)).contains("not a PNG or JPEG"))
        refused("GIF89a".toByteArray() + ByteArray(40))
        refused("<html><script>alert(1)</script></html>".toByteArray())
    }

    @Test
    fun `what only claims to be a picture is refused`() {
        // The first bytes of a PNG, then something else.
        val spoofed = Pictures.png().copyOf(8) + Pictures.MALICIOUS_SVG.toByteArray()
        assertTrue(refused(spoofed).contains("could not be read"))
        assertTrue(refused(Pictures.png().copyOf(60)).contains("could not be read"))
        assertTrue(refused(Pictures.jpeg().copyOf(30)).contains("could not be read"))
        assertTrue(refused(ByteArray(0)).contains("empty"))
    }

    @Test
    fun `too many bytes or pixels are refused before the picture is unpacked`() {
        assertTrue(refused(Pictures.png().copyOf(IconImages.MAX_BYTES + 1)).contains("2 MiB"))
        // Few bytes, many pixels: an empty picture packs very small.
        val bomb = Pictures.bytes(Pictures.image(4097, 4097, BufferedImage.TYPE_BYTE_BINARY, paint = null), "png")
        assertTrue(bomb.size < 50_000, "${bomb.size}")
        assertTrue(refused(bomb).contains("4096"))
        assertTrue(refused(Pictures.bytes(Pictures.image(4097, 1, paint = null), "png")).contains("4096"))
        IconImages.normalize(Pictures.bytes(Pictures.image(4096, 8, paint = null), "png"))
    }

    @Test
    fun `an animated png is refused`() {
        val still = Pictures.png()
        val at = String(still, Charsets.ISO_8859_1).indexOf("IDAT") - 4
        // An acTL chunk before the picture data is what makes a PNG animated.
        val animated = still.copyOfRange(0, at) + byteArrayOf(0, 0, 0, 8) + "acTL".toByteArray() + ByteArray(12) + still.copyOfRange(at, still.size)
        assertTrue(refused(animated).contains("animated"))
    }
}
