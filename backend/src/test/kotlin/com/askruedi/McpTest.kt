package com.askruedi

import io.quarkiverse.mcp.server.ToolResponse
import io.quarkiverse.mcp.server.test.McpAssured
import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.hamcrest.CoreMatchers.equalTo
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

@QuarkusTest
class McpTest {

    private lateinit var ws: String

    private data class Result(val error: Boolean, val text: String) {
        val json get() = Json.parseToJsonElement(text).jsonObject
        fun field(name: String) = json[name]!!.jsonPrimitive.content
    }

    private fun call(tool: String, vararg args: Pair<String, Any>): Result {
        val client = McpAssured.newConnectedStreamableClient()
        try {
            var response: ToolResponse? = null
            client.`when`().toolsCall(tool, mapOf(*args)) { response = it }.thenAssertResults()
            return Result(response!!.isError, response.firstContent().asText().text())
        } finally {
            client.disconnect()
        }
    }

    @BeforeEach
    fun workspace() {
        ws = "mcp-${UUID.randomUUID().toString().take(8)}"
        val created = call("workspace_create", "name" to "MCP test", "key" to ws)
        assertFalse(created.error, created.text)
    }

    @Test
    fun `the tool list covers what Ruedi offers, with delete tools marked destructive`() {
        val client = McpAssured.newConnectedStreamableClient()
        try {
            client.`when`().toolsList { page ->
                assertEquals(
                    setOf(
                        "modeling_guide", "workspace_list", "workspace_create", "workspace_update", "workspace_delete",
                        "model_outline", "model_health", "element_list", "element_get", "element_create", "element_update", "element_delete",
                        "relationship_list", "relationship_create", "relationship_update", "relationship_delete",
                        "group_create", "group_update", "group_delete",
                        "environment_create", "environment_update", "environment_delete",
                        "view_list", "view_get", "view_create", "view_update", "view_delete",
                        "view_add_elements", "view_remove_elements", "view_move_elements", "view_arrange",
                        "view_catch_up", "view_set_attachment", "view_set_layout",
                        "technology_list", "technology_get", "technology_create", "technology_update", "technology_delete",
                        "technology_usage", "technology_merge",
                        "technology_starter_list", "technology_starter_add", "technology_icon_list",
                    ),
                    page.tools().map { it.name() }.toSet(),
                )
                assertTrue(page.findByName("element_delete").annotations().get().destructiveHint())
                assertTrue(page.findByName("relationship_delete").annotations().get().destructiveHint())
                assertTrue(page.findByName("group_delete").annotations().get().destructiveHint())
                assertTrue(page.findByName("environment_delete").annotations().get().destructiveHint())
                assertTrue(page.findByName("view_delete").annotations().get().destructiveHint())
                assertTrue(page.findByName("technology_delete").annotations().get().destructiveHint())
                assertTrue(page.findByName("view_get").annotations().get().readOnlyHint())
                assertTrue(page.findByName("technology_merge").annotations().get().destructiveHint())
                assertEquals(44, page.tools().size)
                // The brand is askRuedi, or Ruedi; never in lower case where people read it.
                for (tool in page.tools()) assertFalse(Regex("""\bruedi\b""").containsMatchIn(tool.description()), tool.name())
                assertTrue(page.findByName("modeling_guide").description().contains("askRuedi"))
                assertTrue(page.findByName("workspace_delete").annotations().get().destructiveHint())
            }.thenAssertResults()
        } finally {
            client.disconnect()
        }
    }

    @Test
    fun `the guide names the kinds, the external flag and the rules`() {
        val guide = call("modeling_guide")
        assertFalse(guide.error)
        for (expected in listOf("person", "software_system", "internal", "external", "stale_version", "bounded contexts", "\"CRM\" and \"crm\"")) {
            assertTrue(guide.text.contains(expected), "guide should mention $expected")
        }
    }

    @Test
    fun `an element created over MCP is compact json and is visible over REST`() {
        val created = call("element_create", "workspace" to ws, "kind" to "software_system", "name" to "Payment Provider",
            "description" to "Takes card payments", "external" to true)
        assertFalse(created.error, created.text)
        assertFalse(created.text.contains("\n"), "one line")
        assertTrue(created.text.contains("\"kind\":\"software_system\""))
        assertTrue(created.text.contains("\"external\":true"))

        given().get("/api/workspaces/$ws/model/software-systems/${created.field("id")}").then()
            .statusCode(200).body("name", equalTo("Payment Provider")).body("external", equalTo(true))
    }

    @Test
    fun `an element created over REST is visible over MCP, in the outline and on its own`() {
        val id: String = given().contentType(ContentType.JSON).body("""{"name":"Customer","external":true}""")
            .post("/api/workspaces/$ws/model/people").then().statusCode(201).extract().path("id")

        val outline = call("model_outline", "workspace" to ws)
        assertFalse(outline.error, outline.text)
        assertTrue(outline.text.contains("person (1)"))
        assertTrue(outline.text.contains("- Customer [external] id=$id version=1 | NO DESCRIPTION"), outline.text)
        assertTrue(outline.text.contains("software_system (0)"))

        assertEquals("Customer", call("element_get", "workspace" to ws, "id" to id).field("name"))
    }

    @Test
    fun `update changes only the fields it is given, and an empty description clears it`() {
        val created = call("element_create", "workspace" to ws, "kind" to "person", "name" to "Clerk", "description" to "Files things")
        val id = created.field("id")

        val moved = call("element_update", "workspace" to ws, "id" to id, "version" to 1, "external" to true)
        assertFalse(moved.error, moved.text)
        assertEquals("Clerk", moved.field("name"))
        assertEquals("Files things", moved.field("description"))
        assertEquals("true", moved.field("external"))
        assertEquals(2, moved.json["version"]!!.jsonPrimitive.int)

        val cleared = call("element_update", "workspace" to ws, "id" to id, "version" to 2, "description" to "")
        assertFalse(cleared.error, cleared.text)
        assertFalse(cleared.json.containsKey("description"))
    }

    @Test
    fun `a stale version fails with the code and the current record`() {
        val id = call("element_create", "workspace" to ws, "kind" to "person", "name" to "Racer").field("id")
        call("element_update", "workspace" to ws, "id" to id, "version" to 1, "name" to "Winner")
        val stale = call("element_update", "workspace" to ws, "id" to id, "version" to 1, "name" to "Loser")
        assertTrue(stale.error)
        assertEquals("stale_version", stale.field("code"))
        assertEquals("Winner", stale.json["current"]!!.jsonObject["name"]!!.jsonPrimitive.content)
    }

    @Test
    fun `an unknown argument is refused instead of ignored`() {
        val id = call("element_create", "workspace" to ws, "kind" to "person", "name" to "Typo target").field("id")
        val result = call("element_update", "workspace" to ws, "id" to id, "version" to 1, "desciption" to "oops")
        assertTrue(result.error, result.text)
        assertEquals("validation_failed", result.field("code"))
        assertEquals("desciption", result.json["errors"]!!.jsonArray[0].jsonObject["field"]!!.jsonPrimitive.content)
        assertEquals(1, call("element_get", "workspace" to ws, "id" to id).json["version"]!!.jsonPrimitive.int)
    }

    @Test
    fun `rule violations carry the same codes as REST`() {
        assertEquals("validation_failed", call("element_create", "workspace" to ws, "kind" to "container", "name" to "X").field("code"))
        assertEquals("validation_failed", call("element_create", "workspace" to ws, "kind" to "person", "name" to "X", "technologies" to listOf("no-such-id")).field("code"))
        call("element_create", "workspace" to ws, "kind" to "person", "name" to "Twin")
        assertEquals("name_taken", call("element_create", "workspace" to ws, "kind" to "person", "name" to "twin").field("code"))
        assertEquals("not_found", call("element_get", "workspace" to ws, "id" to "missing").field("code"))
        assertEquals("not_found", call("model_outline", "workspace" to "no-such-workspace").field("code"))
        val taken = call("workspace_create", "name" to "Again", "key" to ws)
        assertEquals("key_taken", taken.field("code"))
        assertEquals("$ws-2", taken.field("suggestion"))
    }

    @Test
    fun `workspaces can be listed, renamed and deleted`() {
        assertTrue(call("workspace_list").text.contains("\"key\":\"$ws\""))
        val renamed = call("workspace_update", "workspace" to ws, "version" to 1, "name" to "Renamed by an agent")
        assertEquals("Renamed by an agent", renamed.field("name"))
        val id = call("element_create", "workspace" to ws, "kind" to "person", "name" to "Doomed").field("id")
        assertFalse(call("element_delete", "workspace" to ws, "id" to id).error)
        assertFalse(call("workspace_delete", "workspace" to ws).error)
        given().get("/api/workspaces/$ws").then().statusCode(404)
    }
}
