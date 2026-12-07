package com.askruedi.core.config

import io.smallrye.config.ConfigMapping
import io.smallrye.config.WithDefault
import java.util.Optional

/** Every setting Ruedi promises to honour. All of them can change without a rebuild. */
@ConfigMapping(prefix = "ruedi")
interface RuediConfig {
    fun db(): Db
    fun mcp(): Mcp
    fun http(): Http
    fun showcase(): Showcase

    interface Db {
        @WithDefault("sqlite")
        fun kind(): DbKind

        /** SQLite only. */
        @WithDefault("./data/ruedi.db")
        fun path(): String

        @WithDefault("localhost")
        fun host(): String
        fun port(): Optional<Int>

        @WithDefault("ruedi")
        fun name(): String
        fun username(): Optional<String>
        fun password(): Optional<String>

        /** A full JDBC URL. Overrides host, port and name. */
        fun url(): Optional<String>
        fun poolSize(): Optional<Int>
    }

    interface Mcp {
        @WithDefault("true")
        fun enabled(): Boolean
    }

    interface Showcase {
        /** Whether a new install starts with the Acme Corp workspace. Only a new database gets it. */
        @WithDefault("true")
        fun enabled(): Boolean
    }

    interface Http {
        @WithDefault("8080")
        fun port(): Int

        @WithDefault("0.0.0.0")
        fun host(): String
    }
}

enum class DbKind(val folder: String, val driver: String, val defaultPort: Int) {
    SQLITE("sqlite", "org.sqlite.JDBC", 0),
    MYSQL("mysql", "com.mysql.cj.jdbc.Driver", 3306),
    POSTGRES("postgres", "org.postgresql.Driver", 5432),
}
