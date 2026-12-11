package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.quarkus.test.junit.QuarkusTestProfile
import io.quarkus.test.junit.TestProfile
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import org.hamcrest.CoreMatchers.containsString
import org.hamcrest.CoreMatchers.equalTo
import org.junit.jupiter.api.Test
import java.nio.file.Files
import java.util.UUID

/** A storage directory that cannot be used: Ruedi says so and keeps working; it does not quietly use another. */
@QuarkusTest
@TestProfile(StorageUnusableTest.BadRoot::class)
class StorageUnusableTest {

    class BadRoot : QuarkusTestProfile {
        // A directory "below" a regular file can never be made.
        override fun getConfigOverrides() =
            mapOf("ruedi.storage.local.root" to Files.createTempFile("ruedi-not-a-directory", ".txt").resolve("files").toString())
    }

    @Test
    fun `uploads are refused with the reason, the page shows it, and the rest works`() {
        given().get("/api/admin/storage").then().statusCode(200)
            .body("usable", equalTo(false)).body("provider", equalTo("local"))
            .body("root", containsString("ruedi-not-a-directory")).body("problem", containsString("ruedi-not-a-directory"))
        given().post("/api/admin/storage/test").then().statusCode(200).body("usable", equalTo(false))

        val ws = "nostore-${UUID.randomUUID().toString().take(8)}"
        given().contentType(ContentType.JSON).body("""{"name":"No storage","key":"$ws"}""").post("/api/workspaces").then().statusCode(201)
        given().contentType("image/png").body(Pictures.png()).post("/api/workspaces/$ws/technologies/icons")
            .then().statusCode(503).body("code", equalTo("storage_unavailable"))
        // Everything that needs no file is as before, library logos included.
        given().contentType(ContentType.JSON).body("""{"name":"Kotlin","icon":"devicon:kotlin"}""").post("/api/workspaces/$ws/technologies").then().statusCode(201)
        given().post("/api/workspaces/$ws/technologies/starters/angular").then().statusCode(201)
        given().get("/api/technology-icons/devicon/kotlin.svg").then().statusCode(200)
        given().delete("/api/workspaces/$ws").then().statusCode(204)
    }
}
