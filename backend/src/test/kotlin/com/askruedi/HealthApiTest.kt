package com.askruedi

import io.quarkiverse.mcp.server.ToolResponse
import io.quarkiverse.mcp.server.test.McpAssured
import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import io.restassured.path.json.JsonPath
import org.hamcrest.CoreMatchers.equalTo
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

/** The health check of a workspace through REST and MCP: what it finds, and that it follows every change. */
@QuarkusTest
class HealthApiTest {

    private lateinit var ws: String
    private val model get() = "/api/workspaces/$ws/model"
    private val views get() = "/api/workspaces/$ws/views"

    @BeforeEach
    fun workspace() {
        ws = newWorkspace()
    }

    private fun newWorkspace(): String {
        val key = "health-${UUID.randomUUID().toString().take(8)}"
        given().contentType(ContentType.JSON).body("""{"name":"Health test","key":"$key"}""").post("/api/workspaces").then().statusCode(201)
        return key
    }

    private fun post(path: String, body: String) = given().contentType(ContentType.JSON).body(body).post(path)
    private fun id(path: String, body: String): String = post(path, body).then().statusCode(201).extract().path("id")
    private fun health(workspace: String = ws): JsonPath = given().get("/api/workspaces/$workspace/model/health").then().statusCode(200).extract().jsonPath()
    private fun ids(report: JsonPath): List<String> = report.getList("findings.id")

    private fun element(collection: String, name: String, extra: String = ""): String =
        id("$model/$collection", """{"name":"$name","description":"Described"$extra}""")

    private fun relate(source: String, target: String, description: String? = "uses"): String =
        id("$model/relationships", """{"source":"$source","target":"$target"${description?.let { ""","description":"$it"""" } ?: ""}}""")

    /** A user, a shop with an API that has one component, all described and connected. */
    private fun shop(): Map<String, String> {
        val user = element("people", "User")
        val shop = element("software-systems", "Shop")
        val api = element("containers", "API", ""","parent":"$shop","technology":"Kotlin"""")
        val orders = element("components", "Orders", ""","parent":"$api","technology":"Kotlin"""")
        relate(user, orders)
        return mapOf("user" to user, "shop" to shop, "api" to api, "orders" to orders)
    }

    @Test
    fun `an empty workspace is checked and has no findings`() {
        val report = health()
        assertEquals(0, report.getInt("elementsChecked"))
        assertEquals(listOf(0, 0), listOf(report.getInt("warnings"), report.getInt("suggestions")))
        assertEquals(emptyList<String>(), ids(report))
        assertTrue(report.getList<String>("rules.id").containsAll(listOf("missing_technology", "element_missing_from_view")))
        assertFalse(report.getString("checkedAt").isNullOrBlank())
    }

    @Test
    fun `an unknown workspace is not found`() {
        given().get("/api/workspaces/no-such-workspace/model/health").then().statusCode(404).body("code", equalTo("not_found"))
    }

    @Test
    fun `findings are counted from the model, sorted by severity, and go when they are fixed`() {
        val shop = id("$model/software-systems", """{"name":"Shop"}""")
        val api = id("$model/containers", """{"name":"API","parent":"$shop"}""")

        var report = health()
        assertEquals(2, report.getInt("elementsChecked"))
        assertEquals(3, report.getInt("warnings"))
        assertEquals(2, report.getInt("suggestions"))
        assertEquals(
            listOf(
                // Within a rule by subject: "Shop" before "Shop / API".
                "missing_element_description:$shop", "missing_element_description:$api", "missing_technology:$api",
                "unconnected_element:$shop", "unconnected_element:$api",
            ),
            ids(report),
        )
        assertEquals(listOf("warning", "warning", "warning", "suggestion", "suggestion"), report.getList<String>("findings.severity"))
        assertEquals("Shop / API", report.getString("findings.find { it.id == 'missing_technology:$api' }.subject"))

        given().contentType(ContentType.JSON)
            .body("""{"name":"API","description":"Serves the shop","technology":"Kotlin","parent":"$shop","version":1}""")
            .put("$model/containers/$api").then().statusCode(200)
        report = health()
        assertEquals(1, report.getInt("warnings"))
        assertEquals(listOf("missing_element_description:$shop", "unconnected_element:$shop", "unconnected_element:$api"), ids(report))

        given().delete("$model/software-systems/$shop").then().statusCode(204)
        assertEquals(emptyList<String>(), ids(health()))
    }

    @Test
    fun `a relationship without a description is a warning and connects its ends`() {
        val e = shop()
        assertEquals(emptyList<String>(), ids(health()).filterNot { it.startsWith("missing_component_view") })
        val other = element("software-systems", "Mail")
        assertEquals(listOf("unconnected_element:$other"), ids(health()).filter { it.startsWith("unconnected") })
        val r = relate(e.getValue("api"), other, description = null)
        val report = health()
        assertEquals(listOf("missing_relationship_description:$r"), ids(report).filterNot { it.startsWith("missing_component_view") })
        assertEquals("API → Mail", report.getString("findings.find { it.relationship == '$r' }.subject"))
    }

    @Test
    fun `an element that fits a view and is not on it is a warning until it is added or dismissed`() {
        val e = shop()
        val view: String = post(views, """{"kind":"system_context","scope":"${e["shop"]}","name":"Shop: context"}""")
            .then().statusCode(201).extract().path("id")
        fun missing() = ids(health()).filter { it.startsWith("element_missing_from_view") }
        // Whatever a new view starts with, catching up leaves nothing pending.
        post("$views/$view/catch-up", """{"add":"accept"}""").then().statusCode(200)
        assertEquals(emptyList<String>(), missing())

        val mail = element("software-systems", "Mail")
        relate(e.getValue("shop"), mail)
        val report = health()
        val finding = "element_missing_from_view:$mail:$view"
        assertEquals(listOf(finding), missing())
        assertEquals("warning", report.getString("findings.find { it.id == '$finding' }.severity"))
        assertEquals(view, report.getString("findings.find { it.id == '$finding' }.view"))
        assertEquals("Shop: context", report.getString("findings.find { it.id == '$finding' }.viewName"))

        // Left off on purpose: the view's own dismissal is respected.
        post("$views/$view/catch-up", """{"add":"dismiss"}""").then().statusCode(200)
        assertEquals(emptyList<String>(), missing())

        val audit = element("software-systems", "Audit")
        relate(e.getValue("shop"), audit)
        assertEquals(listOf("element_missing_from_view:$audit:$view"), missing())
        post("$views/$view/catch-up", """{"add":"accept"}""").then().statusCode(200)
        assertEquals(emptyList<String>(), missing())

        // Taken off by hand: not asked for again.
        given().queryParam("ids", audit).delete("$views/$view/elements").then().statusCode(200)
        assertEquals(emptyList<String>(), missing())
    }

    @Test
    fun `a container with components and no component diagram is a suggestion`() {
        val e = shop()
        val finding = "missing_component_view:${e["api"]}"
        var report = health()
        assertEquals(listOf(finding), ids(report))
        assertEquals("suggestion", report.getString("findings[0].severity"))
        assertEquals("Shop / API", report.getString("findings[0].subject"))

        post(views, """{"kind":"component","scope":"${e["api"]}","name":"API: components"}""").then().statusCode(201)
        report = health()
        assertFalse(finding in ids(report))
    }

    @Test
    fun `a check covers one workspace only`() {
        id("$model/software-systems", """{"name":"Undescribed"}""")
        val other = newWorkspace()
        assertEquals(2, ids(health()).size)
        assertEquals(0, health(other).getInt("elementsChecked"))
        assertEquals(emptyList<String>(), ids(health(other)))
    }

    @Test
    fun `writes that break an invariant are still refused`() {
        val e = shop()
        post("$model/relationships", """{"source":"${e["shop"]}","target":"${e["api"]}","description":"contains"}""")
            .then().statusCode(400).body("code", equalTo("validation_failed"))
        post("$model/components", """{"name":"Stray","parent":"${e["shop"]}"}""").then().statusCode(400)
    }

    @Test
    fun `an agent reads the same report, and sees its own changes in the next one`() {
        fun call(tool: String, vararg args: Pair<String, Any>): JsonPath {
            val client = McpAssured.newConnectedStreamableClient()
            try {
                var response: ToolResponse? = null
                client.`when`().toolsCall(tool, mapOf(*args)) { response = it }.thenAssertResults()
                assertFalse(response!!.isError, response.firstContent().asText().text())
                return JsonPath.from(response.firstContent().asText().text())
            } finally {
                client.disconnect()
            }
        }
        val created = call("element_create", "workspace" to ws, "kind" to "person", "name" to "Agent-made")
        val person = created.getString("id")
        val report = call("model_health", "workspace" to ws)
        assertEquals(ids(health()), report.getList<String>("findings.id"))
        assertEquals(listOf("missing_element_description:$person", "unconnected_element:$person"), report.getList<String>("findings.id"))
        assertEquals("Open the element and describe it in a sentence or two.", report.getString("rules.find { it.id == 'missing_element_description' }.resolution"))

        call("element_update", "workspace" to ws, "id" to person, "version" to created.getInt("version"), "description" to "Made by an agent")
        assertEquals(listOf("unconnected_element:$person"), ids(health()))
    }
}
