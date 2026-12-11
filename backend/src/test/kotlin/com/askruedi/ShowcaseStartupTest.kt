package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.quarkus.test.junit.QuarkusTestProfile
import io.quarkus.test.junit.TestProfile
import io.restassured.RestAssured.given
import org.hamcrest.CoreMatchers.equalTo
import org.junit.jupiter.api.Test
import java.nio.file.Files

/** A new SQLite file with the showcase switched on: the application starts with both showcases, `askruedi` and `acme`. */
@QuarkusTest
@TestProfile(ShowcaseStartupTest.NewDatabaseShowcaseOn::class)
class ShowcaseStartupTest {

    class NewDatabaseShowcaseOn : QuarkusTestProfile {
        override fun getConfigOverrides(): Map<String, String> {
            val dir = Files.createTempDirectory("ruedi-showcase-")
            Runtime.getRuntime().addShutdownHook(Thread { dir.toFile().deleteRecursively() })
            val file = dir.resolve("ruedi.db").toAbsolutePath()
            return mapOf(
                "ruedi.db.kind" to "sqlite",
                "ruedi.db.path" to file.toString(),
                // The MySQL and PostgreSQL runs set a URL, which would beat the path.
                "ruedi.db.url" to "jdbc:sqlite:$file",
                "ruedi.showcase.enabled" to "true",
            )
        }
    }

    @Test
    fun `a new database starts with both showcases and their views`() {
        given().get("/api/workspaces/acme").then().statusCode(200).body("name", equalTo("Acme Corp"))
        given().get("/api/workspaces/acme/views").then().statusCode(200).body("total", equalTo(4))
        given().get("/api/workspaces/askruedi").then().statusCode(200).body("name", equalTo("askRuedi"))
        given().get("/api/workspaces/askruedi/views").then().statusCode(200).body("total", equalTo(3))
    }
}
