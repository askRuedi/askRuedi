package com.askruedi.core.db

import com.askruedi.core.config.DbKind
import com.askruedi.core.config.RuediConfig
import com.zaxxer.hikari.HikariConfig
import com.zaxxer.hikari.HikariDataSource
import io.quarkus.runtime.Startup
import jakarta.annotation.PostConstruct
import jakarta.annotation.PreDestroy
import jakarta.enterprise.context.ApplicationScoped
import jakarta.enterprise.inject.Instance
import org.flywaydb.core.Flyway
import org.flywaydb.core.api.migration.JavaMigration
import org.jboss.logging.Logger
import org.jetbrains.exposed.v1.jdbc.Database
import org.jetbrains.exposed.v1.jdbc.transactions.transaction
import java.nio.file.Files
import java.nio.file.Path

/**
 * Ruedi's one door to the database. It builds the connection pool from `ruedi.db.*` at startup,
 * brings the schema up to date and hands the pool to Exposed. Quarkus's own datasources are not
 * used, because they fix the database kind when the application is built.
 */
@Startup
@ApplicationScoped
class Db(private val config: RuediConfig, private val migrations: Instance<JavaMigration>) {

    private val log = Logger.getLogger(Db::class.java)
    private lateinit var pool: HikariDataSource
    private lateinit var database: Database

    val kind: DbKind get() = config.db().kind()

    /**
     * Whether the database was new at this start: it had no schema history, so every migration ran
     * just now. Work that only a new install should do asks this.
     */
    val isNew: Boolean get() = new

    private var new = false

    @PostConstruct
    fun start() {
        val db = config.db()
        val hikari = HikariConfig().apply {
            driverClassName = db.kind().driver
            jdbcUrl = db.url().orElseGet { defaultUrl(db) }
            db.username().ifPresent { username = it }
            db.password().ifPresent { password = it }
            poolName = "ruedi"
            maximumPoolSize = db.poolSize().orElse(if (db.kind() == DbKind.SQLITE) 4 else 10)
            if (db.kind() == DbKind.SQLITE) {
                // One writer at a time, taken at the start of a transaction, so writers queue instead of failing.
                addDataSourceProperty("foreign_keys", "true")
                addDataSourceProperty("journal_mode", "WAL")
                addDataSourceProperty("busy_timeout", "10000")
                addDataSourceProperty("transaction_mode", "IMMEDIATE")
            }
        }
        pool = HikariDataSource(hikari)

        val result = Flyway.configure(Thread.currentThread().contextClassLoader)
            .dataSource(pool)
            .locations("classpath:db/migration/${db.kind().folder}")
            .table("ruedi_schema_history")
            // Migrations that need code, each a bean of the module whose data it changes; the same on every database.
            .javaMigrations(*migrations.toList().toTypedArray())
            .load()
            .migrate()
        new = result.initialSchemaVersion == null
        database = Database.connect(pool)
        log.infof(
            "Database ready: %s (%d migrations applied now%s)",
            db.kind().folder, result.migrationsExecuted, if (isNew) ", new database" else "",
        )
    }

    @PreDestroy
    fun stop() {
        if (::pool.isInitialized) pool.close()
    }

    /** Runs [block] in one transaction. Services are the only callers. */
    fun <T> tx(block: () -> T): T = transaction(database) { block() }

    private fun defaultUrl(db: RuediConfig.Db): String = when (db.kind()) {
        DbKind.SQLITE -> {
            val file = Path.of(db.path()).toAbsolutePath()
            file.parent?.let { Files.createDirectories(it) }
            "jdbc:sqlite:$file"
        }
        DbKind.MYSQL -> "jdbc:mysql://${db.host()}:${db.port().orElse(DbKind.MYSQL.defaultPort)}/${db.name()}"
        DbKind.POSTGRES -> "jdbc:postgresql://${db.host()}:${db.port().orElse(DbKind.POSTGRES.defaultPort)}/${db.name()}"
    }
}
