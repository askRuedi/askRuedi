package com.askruedi.core.storage

import java.io.IOException
import java.io.InputStream
import java.nio.file.Files
import java.nio.file.LinkOption
import java.nio.file.Path
import java.nio.file.StandardCopyOption

/**
 * Where Ruedi keeps files that are not rows: today the icons people upload. A file is named by a
 * key the server makes up, lower-case parts with slashes between (`icons/<workspace>/<id>.png`);
 * a key is never a path of the machine and never comes from a caller. What a file is, whose it is
 * and who may read it is recorded in the database by the module that owns it; this only keeps bytes.
 *
 * Another provider (an object store) implements these five functions and nothing else changes:
 * no module sees more of the storage than a key.
 */
interface FileStorage {
    /** Stores [content] under [key], whole or not at all. A file already there is replaced. */
    fun put(key: String, content: InputStream, mediaType: String)

    /** The file's bytes, to be closed by the caller; null when there is no such file. */
    fun open(key: String): InputStream?

    fun exists(key: String): Boolean

    /** Removes the file. Removing one that is not there is not an error. */
    fun delete(key: String)

    /** Writes, reads and removes a small file of its own. Throws [IOException] saying what failed. */
    fun probe()
}

/**
 * Files under one directory of this machine. A write goes to a temporary file beside its place and
 * is moved there in one step, so a reader never sees half a file. A key that would leave the
 * directory (by `..`, an absolute path or a symbolic link) is refused.
 */
class LocalFileStorage(root: Path) : FileStorage {

    val root: Path = root.toAbsolutePath().normalize()

    override fun put(key: String, content: InputStream, mediaType: String) {
        val target = resolve(key)
        Files.createDirectories(target.parent)
        inside(target.parent)
        val temporary = Files.createTempFile(target.parent, ".upload-", ".tmp")
        try {
            Files.copy(content, temporary, StandardCopyOption.REPLACE_EXISTING)
            Files.move(temporary, target, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING)
        } finally {
            Files.deleteIfExists(temporary)
        }
    }

    override fun open(key: String): InputStream? {
        val file = resolve(key)
        if (!Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)) return null
        inside(file.parent)
        return Files.newInputStream(file, LinkOption.NOFOLLOW_LINKS)
    }

    override fun exists(key: String): Boolean = Files.isRegularFile(resolve(key), LinkOption.NOFOLLOW_LINKS)

    override fun delete(key: String) {
        Files.deleteIfExists(resolve(key))
    }

    override fun probe() {
        Files.createDirectories(root)
        val key = "probe/${java.util.UUID.randomUUID()}.txt"
        try {
            put(key, "ruedi".byteInputStream(), "text/plain")
            val read = open(key)?.use { it.readAllBytes().decodeToString() }
            if (read != "ruedi") throw IOException("A file written to $root did not read back as written")
        } finally {
            delete(key)
        }
    }

    private fun resolve(key: String): Path {
        require(KEY.matches(key)) { "Not a storage key: '$key'" }
        return root.resolve(key).normalize().also { require(it.startsWith(root)) { "Not a storage key: '$key'" } }
    }

    /** Refuses a directory that a symbolic link has taken outside the root. */
    private fun inside(directory: Path) {
        if (!directory.toRealPath().startsWith(root.toRealPath())) {
            throw IOException("The storage directory leads outside ${root}: a symbolic link is in the way")
        }
    }

    private companion object {
        /** Parts of lower-case letters, digits, `.`, `_` and `-`, each starting with a letter or digit: no `..`, no leading `/`. */
        val KEY = Regex("[a-z0-9][a-z0-9._-]*(/[a-z0-9][a-z0-9._-]*)*")
    }
}
