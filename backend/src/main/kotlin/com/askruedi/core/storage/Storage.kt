package com.askruedi.core.storage

import com.askruedi.core.config.RuediConfig
import com.askruedi.core.web.RuediException
import io.quarkus.runtime.Startup
import jakarta.annotation.PostConstruct
import jakarta.enterprise.context.ApplicationScoped
import jakarta.ws.rs.GET
import jakarta.ws.rs.POST
import jakarta.ws.rs.Path
import kotlinx.serialization.Serializable
import org.jboss.logging.Logger
import java.nio.file.Path as FilePath

/** What a module with files tells the storage page: how many it has recorded, and how many of them are not in the storage. */
interface StoredFiles {
    fun recorded(): Int
    fun missing(files: FileStorage): Int
}

/**
 * The file storage of this deployment, from `ruedi.storage.*`. It is set where the application is
 * deployed (environment or yml) and read at startup; nothing in the app changes it. A directory
 * that cannot be used does not stop Ruedi and is never swapped for another: it is logged, shown
 * on the storage page, and everything that needs a file answers `storage_unavailable` until it is put right.
 */
@Startup
@ApplicationScoped
class Storage(private val config: RuediConfig) {

    private val log = Logger.getLogger(Storage::class.java)
    private var local: LocalFileStorage? = null

    private var failure: String? = null

    /** Why the storage cannot be used; null when it can. */
    val problem: String? get() = failure

    val provider: String get() = config.storage().provider()
    val configuredRoot: String get() = config.storage().local().root()

    /** The directory as the server resolved it at startup. */
    val root: FilePath get() = FilePath.of(configuredRoot).toAbsolutePath().normalize()

    /** The storage, for the modules that keep files. */
    val files: FileStorage
        get() = local?.takeIf { problem == null }
            ?: throw RuediException(503, RuediException.STORAGE_UNAVAILABLE, "File storage is not available: $problem")

    @PostConstruct
    fun start() {
        if (provider != "local") {
            failure = "ruedi.storage.provider is '$provider'. Only 'local' is supported."
            log.error(problem)
            return
        }
        local = LocalFileStorage(root)
        test()
        if (problem == null) log.infof("File storage ready: %s", root) else log.errorf("File storage cannot be used: %s", problem)
    }

    /** Writes, reads and removes a probe file, and remembers the outcome. */
    fun test(): String? {
        val storage = local ?: return problem
        failure = try {
            storage.probe()
            null
        } catch (e: Exception) {
            "${root}: ${e.message ?: e.javaClass.simpleName}"
        }
        return problem
    }
}

@Serializable
data class StorageInfo(
    /** Always `local`. */
    val provider: String,
    /** The directory as configured, perhaps relative to where the server was started. */
    val configuredRoot: String,
    /** The directory the server uses. */
    val root: String,
    /** Whether a file could be written, read and removed there when last tried. */
    val usable: Boolean,
    val problem: String?,
    /** Files the database knows of, and how many of them are not in the directory. */
    val files: Int,
    val missing: Int,
)

/**
 * The storage as the deployment has it, for the settings page. It only reads and tests: the
 * directory is changed in the environment or the yml file, followed by a restart.
 * shortcut: Ruedi has no users yet, so this is as open as the rest of the API; restrict it to administrators when sign-in arrives.
 */
@Path("/admin/storage")
internal class StorageResource(private val storage: Storage, private val stored: jakarta.enterprise.inject.Instance<StoredFiles>) {

    @GET
    fun get(): StorageInfo {
        val usable = storage.problem == null
        return StorageInfo(
            storage.provider, storage.configuredRoot, storage.root.toString(), usable, storage.problem,
            files = stored.sumOf { it.recorded() },
            missing = if (usable) stored.sumOf { it.missing(storage.files) } else 0,
        )
    }

    /** Tries the directory now: creates it if need be, writes a file, reads it back, removes it. */
    @POST
    @Path("test")
    fun test(): StorageInfo {
        storage.test()
        return get()
    }
}
