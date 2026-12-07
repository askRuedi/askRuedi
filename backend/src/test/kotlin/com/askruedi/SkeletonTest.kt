package com.askruedi

import com.askruedi.views.domain.Arranger
import com.askruedi.views.domain.Card
import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import jakarta.inject.Inject
import org.hamcrest.CoreMatchers.equalTo
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

@QuarkusTest
class SkeletonTest {
    @Inject
    lateinit var arranger: Arranger

    @Test
    fun `the arranger runs inside the application`() {
        val at = arranger.arrange(listOf(Card("Shopper"), Card("Web App", listOf("Online Store"))), listOf("Shopper" to "Web App"))
        assertEquals(setOf("Shopper", "Web App"), at.keys)
        assertTrue(at.getValue("Shopper").y < at.getValue("Web App").y)
    }

    @Test
    fun `resources in core and model are discovered and the database is up`() {
        given().get("/api/info").then().statusCode(200).body("name", equalTo("askRuedi"))
        given().get("/api/workspaces/none/model/people").then().statusCode(404)
        given().get("/q/health/ready").then().statusCode(200).body("status", equalTo("UP"))
    }
}
