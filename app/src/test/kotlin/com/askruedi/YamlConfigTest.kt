package com.askruedi

import com.askruedi.core.config.RuediYamlConfigSourceFactory
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Files
import java.nio.file.Path

class YamlConfigTest {

    @AfterEach
    fun reset() {
        System.clearProperty("ruedi.config")
    }

    @Test
    fun `the named file is read, nested keys become ruedi properties, and it ranks between defaults and environment`(@TempDir dir: Path) {
        val file = dir.resolve("custom.yml")
        Files.writeString(file, "ruedi:\n  db:\n    kind: postgres\n    host: db.internal\n  mcp:\n    enabled: false\n")
        System.setProperty("ruedi.config", file.toString())

        val source = RuediYamlConfigSourceFactory().sources().single()
        assertEquals("postgres", source.getValue("ruedi.db.kind"))
        assertEquals("db.internal", source.getValue("ruedi.db.host"))
        assertEquals("false", source.getValue("ruedi.mcp.enabled"))
        assertTrue(source.ordinal in 251..299, "above packaged defaults (250), below environment variables (300)")
    }

    @Test
    fun `a named file that does not exist stops startup and names the path`(@TempDir dir: Path) {
        val missing = dir.resolve("nope.yml").toString()
        System.setProperty("ruedi.config", missing)
        val error = assertThrows(IllegalStateException::class.java) { RuediYamlConfigSourceFactory().sources() }
        assertTrue(error.message!!.contains(missing))
    }
}
