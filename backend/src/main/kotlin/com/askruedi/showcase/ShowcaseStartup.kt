package com.askruedi.showcase

import com.askruedi.core.config.RuediConfig
import com.askruedi.core.db.Db
import io.quarkus.runtime.StartupEvent
import jakarta.enterprise.context.ApplicationScoped
import jakarta.enterprise.event.Observes
import org.jboss.logging.Logger

/**
 * Whether this start should make the showcase: only when it is switched on and the database is new,
 * that is, it had no schema history before this start. Nothing else counts, so an install whose
 * workspaces were all deleted stays empty.
 */
internal fun shouldCreateShowcase(enabled: Boolean, newDatabase: Boolean): Boolean = enabled && newDatabase

/**
 * Makes the Acme Corp workspace when a new install starts. It runs once the application has started,
 * after [Db] has brought the schema up to date: asking [Db.isNew] makes the database ready first.
 * A failure is logged with its cause and does not keep Ruedi from starting.
 */
@ApplicationScoped
class ShowcaseStartup(private val db: Db, private val config: RuediConfig, private val seeder: ShowcaseSeeder) {

    private val log = Logger.getLogger(ShowcaseStartup::class.java)

    fun onStart(@Observes event: StartupEvent) {
        if (!shouldCreateShowcase(config.showcase().enabled(), db.isNew)) return
        try {
            seeder.create()
            log.infof("Created the showcase workspace '%s' (%s)", AcmeCorp.KEY, AcmeCorp.NAME)
        } catch (e: Exception) {
            log.errorf(e, "Could not create the showcase workspace '%s'; Ruedi starts without it", AcmeCorp.KEY)
        }
    }
}
