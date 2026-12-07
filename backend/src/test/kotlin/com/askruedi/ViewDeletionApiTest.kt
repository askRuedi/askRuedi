package com.askruedi

import com.askruedi.core.db.Db
import com.askruedi.views.persistence.ViewsViewElementTable
import com.askruedi.views.persistence.ViewsViewRelationshipTable
import io.quarkiverse.mcp.server.ToolResponse
import io.quarkiverse.mcp.server.test.McpAssured
import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import io.restassured.path.json.JsonPath
import jakarta.inject.Inject
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.hamcrest.CoreMatchers.equalTo
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

/** What a delete in the model, or of a workspace, takes from Views. */
@QuarkusTest
class ViewDeletionApiTest {

    @Inject
    lateinit var db: Db

    private lateinit var ws: String
    private val model get() = "/api/workspaces/$ws/model"
    private val views get() = "/api/workspaces/$ws/views"

    /** Element ids of the shop model by name, and relationship ids by r1 to r9. */
    private val e = mutableMapOf<String, String>()
    private val r = mutableMapOf<String, String>()

    private lateinit var landscape: String
    private lateinit var store: String
    private lateinit var components: String

    @BeforeEach
    fun shop() {
        val key = "deletion-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"View deletion test","key":"$key"}""").then().statusCode(201)
        ws = key
        shopModel()
        landscape = view("system_landscape", null, "Landscape")
        store = view("container", e["Online Store"], "Store containers")
        components = view("component", e["Order Service"], "Order components")
    }

    private fun post(path: String, body: String) = given().contentType(ContentType.JSON).body(body).post(path)
    private fun put(path: String, body: String) = given().contentType(ContentType.JSON).body(body).put(path)
    private fun id(path: String, body: String): String = post(path, body).then().statusCode(201).extract().path("id")

    private fun element(kind: String, name: String, extra: String = "") {
        e[name] = id("$model/$kind", """{"name":"$name"$extra}""")
    }

    private fun relationship(name: String, source: String, target: String, description: String) {
        r[name] = id("$model/relationships", """{"source":"${e[source]}","target":"${e[target]}","description":"$description"}""")
    }

    /** The shop model of the plan, built through REST. */
    private fun shopModel() {
        element("people", "Shopper", ""","external":true""")
        element("people", "Support Agent")
        element("software-systems", "Online Store")
        element("containers", "Web App", ""","parent":"${e["Online Store"]}"""")
        element("containers", "Order Service", ""","parent":"${e["Online Store"]}"""")
        element("containers", "Orders DB", ""","parent":"${e["Online Store"]}"""")
        element("components", "Checkout Controller", ""","parent":"${e["Order Service"]}"""")
        element("components", "Payment Client", ""","parent":"${e["Order Service"]}"""")
        element("software-systems", "Back Office")
        element("containers", "Admin UI", ""","parent":"${e["Back Office"]}"""")
        element("software-systems", "Payment Provider", ""","external":true""")
        element("software-systems", "Mail Service", ""","external":true""")
        relationship("r1", "Shopper", "Web App", "browses")
        relationship("r2", "Web App", "Order Service", "places orders")
        relationship("r3", "Checkout Controller", "Orders DB", "stores orders")
        relationship("r4", "Payment Client", "Payment Provider", "takes payments via")
        relationship("r5", "Support Agent", "Admin UI", "handles cases")
        relationship("r6", "Admin UI", "Order Service", "reads orders")
        relationship("r7", "Online Store", "Payment Provider", "settles with")
        relationship("r8", "Checkout Controller", "Payment Client", "delegates to")
        relationship("r9", "Web App", "Checkout Controller", "submits checkout")
    }

    /** Creates a view and returns its path. */
    private fun view(kind: String, scope: String?, name: String): String {
        val id: String = post(views, """{"kind":"$kind",${scope?.let { """"scope":"$it",""" } ?: ""}"name":"$name"}""")
            .then().statusCode(201).extract().path("id")
        return "$views/$id"
    }

    private fun read(view: String): JsonPath = given().get(view).then().statusCode(200).extract().jsonPath()

    private fun cardsOf(view: JsonPath): Set<String> = view.getList<String>("elements.element").toSet()

    private fun pendingIds(view: JsonPath): Set<String> =
        listOf("add", "remove", "conflicts").flatMap { view.getList<String>("pending.$it") }.toSet()

    /** Deletes an element over MCP, the one door that reports what went with it, and returns that report. */
    private fun deleteOverMcp(id: String): JsonObject {
        val client = McpAssured.newConnectedStreamableClient()
        try {
            var response: ToolResponse? = null
            client.`when`().toolsCall("element_delete", mapOf("workspace" to ws, "id" to id)) { response = it }.thenAssertResults()
            val text = response!!.firstContent().asText().text()
            assertFalse(response.isError, text)
            return Json.parseToJsonElement(text).jsonObject
        } finally {
            client.disconnect()
        }
    }

    private fun viewsReported(report: JsonObject): Int? =
        report["also"]?.jsonObject?.get("view")?.jsonPrimitive?.int

    private fun rows(element: String): Long =
        db.tx { ViewsViewElementTable.selectAll().where { ViewsViewElementTable.elementId eq element }.count() }

    @Test
    fun `deleting a system deletes the views scoped to it or to something inside it and says so`() {
        assertEquals(2, viewsReported(deleteOverMcp(e["Online Store"]!!)))
        given().get(store).then().statusCode(404)
        given().get(components).then().statusCode(404)
        val remaining = read(landscape)
        assertFalse(e["Online Store"] in cardsOf(remaining))
        assertEquals(setOf("Shopper", "Support Agent", "Back Office", "Payment Provider", "Mail Service").map { e[it] }.toSet(), cardsOf(remaining))
        given().get(views).then().statusCode(200).body("total", equalTo(1))
    }

    @Test
    fun `deleting what a view is scoped to inside a system counts only that view`() {
        assertEquals(1, viewsReported(deleteOverMcp(e["Order Service"]!!)))
        given().get(components).then().statusCode(404)
        read(store)
    }

    @Test
    fun `deleting an element without views says nothing about views`() {
        assertEquals(null, viewsReported(deleteOverMcp(e["Mail Service"]!!)))
    }

    @Test
    fun `deleting an element takes it off every view`() {
        assertTrue(e["Shopper"] in cardsOf(read(landscape)))
        assertTrue(e["Shopper"] in cardsOf(read(store)))
        given().delete("$model/people/${e["Shopper"]}").then().statusCode(204)
        for (path in listOf(landscape, store, components)) {
            val view = read(path)
            assertFalse(e["Shopper"] in cardsOf(view), path)
            assertFalse(e["Shopper"] in pendingIds(view), path)
        }
        assertEquals(0L, rows(e["Shopper"]!!))
    }

    @Test
    fun `deleting an element forgets that it was taken off by hand`() {
        given().queryParam("ids", e["Web App"]).delete("$store/elements").then().statusCode(200)
        assertTrue(rows(e["Web App"]!!) > 0, "the removal is remembered")
        given().delete("$model/containers/${e["Web App"]}").then().statusCode(204)
        assertEquals(0L, rows(e["Web App"]!!))
    }

    @Test
    fun `deleting a relationship forgets its sides`() {
        put("$store/relationships/${r["r2"]}", """{"sourceSide":"bottom","targetSide":"top"}""").then().statusCode(200)
        fun stored() = db.tx { ViewsViewRelationshipTable.selectAll().where { ViewsViewRelationshipTable.relationshipId eq r["r2"]!! }.count() }
        assertEquals(1L, stored())
        given().delete("$model/relationships/${r["r2"]}").then().statusCode(204)
        assertEquals(0L, stored())
        val lines = read(store).getList<List<String>>("lines.relationships").flatten()
        assertFalse(r["r2"] in lines)
    }

    @Test
    fun `deleting a workspace deletes its views`() {
        val key = ws
        given().delete("/api/workspaces/$key").then().statusCode(204)
        post("/api/workspaces", """{"name":"View deletion test, again","key":"$key"}""").then().statusCode(201)
        given().get("/api/workspaces/$key/views").then().statusCode(200).body("total", equalTo(0))
    }

    @Test
    fun `element_delete reports the views`() {
        val report = deleteOverMcp(e["Online Store"]!!)
        assertEquals(e["Online Store"], report["deleted"]!!.jsonPrimitive.content)
        assertEquals(2, viewsReported(report))
    }
}
