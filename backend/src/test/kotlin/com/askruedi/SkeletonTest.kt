package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import org.hamcrest.CoreMatchers.equalTo
import org.junit.jupiter.api.Test

@QuarkusTest
class SkeletonTest {
    @Test
    fun `resources in core and model are discovered and the database is up`() {
        given().get("/api/info").then().statusCode(200).body("name", equalTo("askRuedi"))
        given().get("/api/workspaces/none/model/people").then().statusCode(404)
        given().get("/q/health/ready").then().statusCode(200).body("status", equalTo("UP"))
    }
}
