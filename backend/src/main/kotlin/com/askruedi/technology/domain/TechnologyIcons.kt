package com.askruedi.technology.domain

import com.askruedi.core.db.Db
import com.askruedi.core.storage.FileStorage
import com.askruedi.core.storage.Storage
import com.askruedi.core.storage.StoredFiles
import com.askruedi.core.web.RuediException
import com.askruedi.core.workspace.WorkspaceCleanup
import com.askruedi.core.workspace.WorkspaceService
import com.askruedi.technology.persistence.TechnologyIconTable
import com.askruedi.technology.persistence.TechnologyTable
import jakarta.enterprise.context.ApplicationScoped
import kotlinx.serialization.Serializable
import org.jboss.logging.Logger
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.less
import org.jetbrains.exposed.v1.core.like
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.selectAll
import java.io.InputStream
import java.util.UUID

/** An uploaded icon, as its upload answers. */
@Serializable
data class UploadedIcon(
    val id: String,
    /** The reference a technology's `icon` takes: `upload:<id>`. */
    val icon: String,
    val mediaType: String,
    val size: Long,
    val width: Int,
    val height: Int,
)

/**
 * The icons people upload, for the technologies of their workspace.
 *
 * An upload is stored at once and belongs to its workspace; it shows nowhere until a technology
 * of that workspace is saved with it. One that no technology has is removed: at once when the
 * technology that had it changes its icon, is deleted or is merged away, and after [STAGED_MILLIS]
 * when it was uploaded and then never used (a form that was cancelled). Removal takes the file
 * first and its record after, under the workspace's lock, so a failure leaves a record that the
 * next sweep tries again, never a technology pointing at nothing.
 */
@ApplicationScoped
class TechnologyIcons(
    private val db: Db,
    private val workspaces: WorkspaceService,
    private val storage: Storage,
) : WorkspaceCleanup, StoredFiles {

    private val log = Logger.getLogger(TechnologyIcons::class.java)
    private val i = TechnologyIconTable
    private val t = TechnologyTable

    fun upload(workspace: String, bytes: ByteArray): UploadedIcon {
        val image = IconImages.normalize(bytes)
        val files = storage.files
        val workspaceId = workspaces.idOf(workspace)
        runCatching { sweep(workspace) }.onFailure { log.warn("Unused icons could not be removed", it) }
        val id = UUID.randomUUID().toString()
        val key = "icons/$workspaceId/$id.png"
        try {
            db.tx {
                // The workspace may have been deleted since: its foreign key refuses the record then.
                i.insert {
                    it[i.id] = id
                    it[i.workspaceId] = workspaceId
                    it[storageKey] = key
                    it[mediaType] = PNG
                    it[size] = image.png.size.toLong()
                    it[width] = image.width
                    it[height] = image.height
                    it[createdAt] = System.currentTimeMillis()
                }
                // Last, so that a file is only there when its record is about to be.
                try {
                    files.put(key, image.png.inputStream(), PNG)
                } catch (e: Exception) {
                    throw unavailable(e)
                }
            }
        } catch (e: Exception) {
            // The record did not make it: neither may the file.
            runCatching { files.delete(key) }
            throw e
        }
        return UploadedIcon(id, "$UPLOAD$id", PNG, image.png.size.toLong(), image.width, image.height)
    }

    /** The picture of an icon of this workspace, to be closed by the caller. An icon of another workspace is not found. */
    fun open(workspace: String, id: String): InputStream {
        val key = db.tx {
            val workspaceId = workspaces.idOf(workspace)
            i.select(i.storageKey).where { (i.id eq id) and (i.workspaceId eq workspaceId) }.singleOrNull()?.get(i.storageKey)
        } ?: throw RuediException.notFound("icon", id)
        return try {
            storage.files.open(key)
        } catch (e: java.io.IOException) {
            throw unavailable(e)
        } ?: throw RuediException.notFound("icon", id)
    }

    /** Whether [icon] is `upload:<id>` of an icon of this workspace. Called inside the catalogue's transaction. */
    fun has(workspaceId: String, icon: String): Boolean = icon.startsWith(UPLOAD) &&
        !i.select(i.id).where { (i.id eq icon.removePrefix(UPLOAD)) and (i.workspaceId eq workspaceId) }.empty()

    /** Removes those of [icons] (references) that no technology of the workspace has any more. After the change that let go of them is stored. */
    fun discard(workspace: String, icons: Collection<String?>) {
        val ids = icons.filterNotNull().filter { it.startsWith(UPLOAD) }.map { it.removePrefix(UPLOAD) }.toSet()
        if (ids.isEmpty()) return
        runCatching { remove(workspace) { row -> row.id in ids } }
            .onFailure { log.warn("An icon that is no longer used could not be removed; the next upload tries again", it) }
    }

    /** Removes the icons that were uploaded a while ago and that no technology has. */
    fun sweep(workspace: String) {
        val before = System.currentTimeMillis() - STAGED_MILLIS
        remove(workspace) { row -> row.createdAt < before }
    }

    private class Stored(val id: String, val key: String, val createdAt: Long)

    private fun remove(workspace: String, which: (Stored) -> Boolean) = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val used = t.select(t.icon).where { (t.workspaceId eq workspaceId) and (t.icon like "$UPLOAD%") }
            .mapTo(hashSetOf()) { it[t.icon]!!.removePrefix(UPLOAD) }
        val unused = i.selectAll().where { i.workspaceId eq workspaceId }
            .map { Stored(it[i.id], it[i.storageKey], it[i.createdAt]) }
            .filter { it.id !in used && which(it) }
        if (unused.isEmpty()) return@tx
        val files = storage.files
        for (icon in unused) {
            files.delete(icon.key)
            i.deleteWhere { i.id eq icon.id }
        }
    }

    /** A workspace that goes takes its files with it; the records go with the workspace. */
    override fun beforeDelete(workspaceId: String) {
        val keys = i.select(i.storageKey).where { i.workspaceId eq workspaceId }.map { it[i.storageKey] }
        if (keys.isEmpty()) return
        val files = runCatching { storage.files }.getOrNull() ?: return
        keys.forEach { key -> runCatching { files.delete(key) }.onFailure { log.warnf("File %s could not be removed", key) } }
    }

    override fun recorded(): Int = db.tx { i.selectAll().count().toInt() }

    override fun missing(files: FileStorage): Int =
        db.tx { i.select(i.storageKey).map { it[i.storageKey] } }.count { key -> runCatching { !files.exists(key) }.getOrDefault(true) }

    private fun unavailable(e: Exception) =
        RuediException(503, RuediException.STORAGE_UNAVAILABLE, "The file storage could not be used: ${e.message ?: e.javaClass.simpleName}")

    companion object {
        const val PNG = "image/png"

        /** How long an upload may wait for its technology to be saved. */
        const val STAGED_MILLIS = 60 * 60 * 1000L
    }
}
