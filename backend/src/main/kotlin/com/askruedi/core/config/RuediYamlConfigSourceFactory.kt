package com.askruedi.core.config

import io.smallrye.config.ConfigSourceContext
import io.smallrye.config.ConfigSourceFactory
import io.smallrye.config.source.yaml.YamlConfigSource
import org.eclipse.microprofile.config.spi.ConfigSource
import java.nio.file.Files
import java.nio.file.Path
import java.util.OptionalInt

/**
 * Reads exactly one yml file: the one named by RUEDI_CONFIG, else ./ruedi.yml, else ./config/ruedi.yml.
 * Its ordinal sits above the packaged defaults (250) and below environment variables (300).
 */
class RuediYamlConfigSourceFactory : ConfigSourceFactory {

    override fun getConfigSources(context: ConfigSourceContext): Iterable<ConfigSource> = sources()

    fun sources(): List<ConfigSource> {
        val file = locate() ?: return emptyList()
        return listOf(YamlConfigSource(file.toUri().toURL(), ORDINAL))
    }

    override fun getPriority(): OptionalInt = OptionalInt.of(ORDINAL)

    private fun locate(): Path? {
        val explicit = System.getProperty("ruedi.config") ?: System.getenv("RUEDI_CONFIG")
        if (!explicit.isNullOrBlank()) {
            val path = Path.of(explicit)
            check(Files.isRegularFile(path)) { "RUEDI_CONFIG names '$explicit', which is not a readable file" }
            return path
        }
        return listOf(Path.of("ruedi.yml"), Path.of("config", "ruedi.yml")).firstOrNull { Files.isRegularFile(it) }
    }

    private companion object {
        const val ORDINAL = 275
    }
}
