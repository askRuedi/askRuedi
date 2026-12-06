package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.quarkus.test.junit.QuarkusTestProfile
import io.quarkus.test.junit.TestProfile
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import org.hamcrest.CoreMatchers.equalTo
import org.junit.jupiter.api.Test

@QuarkusTest
@TestProfile(McpDisabledTest.McpOff::class)
class McpDisabledTest {

    class McpOff : QuarkusTestProfile {
        override fun getConfigOverrides() = mapOf("ruedi.mcp.enabled" to "false")
    }

    @Test
    fun `with mcp switched off its endpoints answer 404 while the api keeps working`() {
        val initialize = """{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"t","version":"1"}}}"""
        given().contentType(ContentType.JSON).accept("application/json, text/event-stream").body(initialize)
            .post("/mcp").then().statusCode(404)
        given().get("/mcp/sse").then().statusCode(404)
        given().get("/api/info").then().statusCode(200).body("mcp.enabled", equalTo(false))
        given().get("/api/workspaces").then().statusCode(200)
    }
}
