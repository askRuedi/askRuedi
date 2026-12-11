package com.askruedi.core.storage

import com.askruedi.core.config.RuediConfig
import com.askruedi.core.web.RuediException
import io.quarkus.runtime.Startup
import jakarta.annotation.PostConstruct
import jakarta.enterprise.context.ApplicationScoped
import org.jboss.logging.Logger
import java.nio.file.Path as FilePath

/**
 * The file storage of this deployment, from `ruedi.storage.*`. It is set where the application is
 * deployed (environment or yml) and read at startup; nothing in the app changes it. A directory
 * that cannot be used does not stop Ruedi and is never swapped for another: it is logged, and
 * everything that needs a file answers `storage_unavailable` until it is put right.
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
