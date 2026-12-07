package com.askruedi

import com.askruedi.core.config.RuediConfig
import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import jakarta.inject.Inject
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Test

/** The tests run with the showcase off, so they start from an empty install. */
@QuarkusTest
class ShowcaseOffTest {

    @Inject
    lateinit var config: RuediConfig

    @Test
    fun `with the setting off no workspace acme appears by itself`() {
        assertFalse(config.showcase().enabled())
        given().get("/api/workspaces/acme").then().statusCode(404)
    }
}
