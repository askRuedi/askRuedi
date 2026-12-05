package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import org.hamcrest.CoreMatchers.equalTo
import org.junit.jupiter.api.Test

@QuarkusTest
class SkeletonTest {
    @Test
    fun `core and model resources are discovered`() {
        given().get("/api/info").then().statusCode(200).body("name", equalTo("ruedi"))
        given().get("/api/ping").then().statusCode(200).body("module", equalTo("model"))
    }
}
