package com.askruedi

import com.askruedi.core.storage.LocalFileStorage
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Assumptions.assumeTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.io.IOException
import java.io.InputStream
import java.nio.file.Files
import java.nio.file.Path
import kotlin.io.path.listDirectoryEntries

/** The local file storage on its own, in a directory of the test. */
class FileStorageTest {

    @TempDir
    lateinit var dir: Path

    private val root get() = dir.resolve("files")
    private val storage get() = LocalFileStorage(root)
    private fun text(key: String) = storage.open(key)?.use { it.readAllBytes().decodeToString() }

    @Test
    fun `a file is written, read, replaced and removed, and survives a new storage on the same directory`() {
        storage.put("icons/ws-1/a.png", "one".byteInputStream(), "image/png")
        assertTrue(storage.exists("icons/ws-1/a.png"))
        assertEquals("one", text("icons/ws-1/a.png"))
        storage.put("icons/ws-1/a.png", "two".byteInputStream(), "image/png")
        assertEquals("two", LocalFileStorage(root).open("icons/ws-1/a.png")!!.use { it.readAllBytes().decodeToString() })

        storage.delete("icons/ws-1/a.png")
        assertFalse(storage.exists("icons/ws-1/a.png"))
        assertNull(storage.open("icons/ws-1/a.png"))
        // Removing what is not there is not an error.
        storage.delete("icons/ws-1/a.png")
        storage.delete("never/was.png")
    }

    @Test
    fun `a key that would leave the directory is refused`() {
        Files.createDirectories(root)
        Files.writeString(dir.resolve("secret.txt"), "secret")
        for (key in listOf("../secret.txt", "icons/../../secret.txt", "/etc/passwd", "icons//a.png", "icons/./a.png", "", ".hidden", "icons/A.png", "a\\b", "icons/a.png/", "c:/x")) {
            assertThrows(IllegalArgumentException::class.java, { storage.open(key) }, key)
            assertThrows(IllegalArgumentException::class.java, { storage.put(key, "x".byteInputStream(), "text/plain") }, key)
            assertThrows(IllegalArgumentException::class.java, { storage.delete(key) }, key)
            assertThrows(IllegalArgumentException::class.java, { storage.exists(key) }, key)
        }
        assertEquals("secret", Files.readString(dir.resolve("secret.txt")))
    }

    @Test
    fun `a symbolic link does not lead a write or a read outside`() {
        val outside = Files.createDirectories(dir.resolve("outside"))
        Files.writeString(outside.resolve("a.png"), "theirs")
        Files.createDirectories(root)
        try {
            Files.createSymbolicLink(root.resolve("icons"), outside)
            Files.createSymbolicLink(root.resolve("link.png"), outside.resolve("a.png"))
        } catch (e: Exception) {
            assumeTrue(false, "this file system has no symbolic links")
        }
        assertThrows(IOException::class.java) { storage.put("icons/b.png", "mine".byteInputStream(), "image/png") }
        assertThrows(IOException::class.java) { storage.open("icons/a.png") }
        // A link in place of a file is not a file of the storage.
        assertNull(storage.open("link.png"))
        assertFalse(storage.exists("link.png"))
        assertEquals(listOf("a.png"), outside.listDirectoryEntries().map { it.fileName.toString() })
        assertEquals("theirs", Files.readString(outside.resolve("a.png")))
    }

    @Test
    fun `a write that fails half way leaves nothing, and what was there stays`() {
        storage.put("icons/a.png", "whole".byteInputStream(), "image/png")
        val broken = object : InputStream() {
            var sent = 0
            override fun read(): Int = if (sent++ < 3) 'x'.code else throw IOException("the upload broke off")
        }
        assertThrows(IOException::class.java) { storage.put("icons/a.png", broken, "image/png") }
        assertThrows(IOException::class.java) { storage.put("icons/b.png", broken, "image/png") }
        assertEquals("whole", text("icons/a.png"))
        // No half file and no temporary file is left.
        assertEquals(listOf("a.png"), root.resolve("icons").listDirectoryEntries().map { it.fileName.toString() })
    }

    @Test
    fun `the probe creates the directory, leaves nothing behind, and says when the directory cannot be used`() {
        storage.probe()
        assertTrue(Files.isDirectory(root))
        assertEquals(emptyList<Path>(), root.resolve("probe").listDirectoryEntries())

        // A file where the directory should be.
        val file = Files.writeString(dir.resolve("a-file"), "x")
        assertThrows(IOException::class.java) { LocalFileStorage(file).probe() }
        assertThrows(IOException::class.java) { LocalFileStorage(file.resolve("below")).probe() }

        // A directory that may not be written to.
        val locked = Files.createDirectories(dir.resolve("locked"))
        assumeTrue(locked.toFile().setWritable(false) && !Files.isWritable(locked), "permissions are not enforced here (running as root?)")
        try {
            assertThrows(IOException::class.java) { LocalFileStorage(locked).probe() }
            assertThrows(IOException::class.java) { LocalFileStorage(locked).put("a.txt", "x".byteInputStream(), "text/plain") }
        } finally {
            locked.toFile().setWritable(true)
        }
    }
}
