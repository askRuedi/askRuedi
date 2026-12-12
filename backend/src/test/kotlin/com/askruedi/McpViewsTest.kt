package com.askruedi

import io.quarkiverse.mcp.server.ToolResponse
import io.quarkiverse.mcp.server.test.McpAssured
import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import io.restassured.path.json.JsonPath
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

/** Views as an agent reaches them: the same abilities as REST, and the outline an agent reads. */
@QuarkusTest
class McpViewsTest {

    private lateinit var ws: String
    private val views get() = "/api/workspaces/$ws/views"

    /** Element ids of the shop model by name, and relationship ids by r1 to r9. */
    private val e = mutableMapOf<String, String>()
    private val r = mutableMapOf<String, String>()

    private data class Result(val error: Boolean, val text: String) {
        val json get() = Json.parseToJsonElement(text).jsonObject
        fun field(name: String) = json[name]!!.jsonPrimitive.content
        fun firstError() = json["errors"]!!.jsonArray[0].jsonObject["field"]!!.jsonPrimitive.content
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

    /** Calls a tool that must succeed and returns its text. */
    private fun ok(tool: String, vararg args: Pair<String, Any>): String {
        val result = call(tool, *args)
        assertFalse(result.error, result.text)
        return result.text
    }

    private fun element(kind: String, name: String, vararg more: Pair<String, Any>) {
        e[name] = Json.parseToJsonElement(ok("element_create", "workspace" to ws, "kind" to kind, "name" to name, *more))
            .jsonObject["id"]!!.jsonPrimitive.content
    }

    private fun relationship(name: String, source: String, target: String, description: String) {
        r[name] = Json.parseToJsonElement(
            ok("relationship_create", "workspace" to ws, "source" to e[source]!!, "target" to e[target]!!, "description" to description),
        ).jsonObject["id"]!!.jsonPrimitive.content
    }

    @BeforeEach
    fun shop() {
        ws = "mcpv-${UUID.randomUUID().toString().take(8)}"
        ok("workspace_create", "name" to "MCP views test", "key" to ws)
        element("person", "Shopper", "external" to true)
        element("person", "Support Agent")
        element("software_system", "Online Store")
        element("container", "Web App", "parent" to e["Online Store"]!!)
        element("container", "Order Service", "parent" to e["Online Store"]!!)
        element("container", "Orders DB", "parent" to e["Online Store"]!!)
        element("component", "Checkout Controller", "parent" to e["Order Service"]!!)
        element("component", "Payment Client", "parent" to e["Order Service"]!!)
        element("software_system", "Back Office")
        element("container", "Admin UI", "parent" to e["Back Office"]!!)
        element("software_system", "Payment Provider", "external" to true)
        element("software_system", "Mail Service", "external" to true)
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

    /** The id in the first line of an outline: `view <id> v1 ...`. */
    private fun idOf(outline: String) = outline.lineSequence().first().split(" ")[1]

    private fun createStore(name: String = "Store containers"): String =
        idOf(ok("view_create", "workspace" to ws, "kind" to "container", "scope" to e["Online Store"]!!, "name" to name))

    private fun rest(view: String): JsonPath = given().get("$views/$view").then().statusCode(200).extract().jsonPath()

    private fun outline(view: String) = ok("view_get", "workspace" to ws, "view" to view)

    /** The lines of one section of an outline: `cards`, `lines` or `pending`. */
    private fun section(outline: String, name: String): List<String> =
        outline.lines().dropWhile { !it.startsWith("$name") }.drop(1).takeWhile { it.startsWith("- ") }

    private fun sidesOf(view: String, relationship: String): Pair<String?, String?> {
        val line = rest(view).getList<Map<String, Any?>>("lines").first { (it["relationships"] as List<*>) == listOf(relationship) }
        return (line["sourceSide"] as String?) to (line["targetSide"] as String?)
    }

    @Test
    fun `an agent creates a container view and reads it`() {
        val created = ok("view_create", "workspace" to ws, "kind" to "container", "scope" to e["Online Store"]!!, "name" to "Online Store: containers")
        val id = idOf(created)
        assertTrue(created.startsWith("view $id v1 container \"Online Store: containers\" scope=${e["Online Store"]} \"Online Store\""), created)

        val read = outline(id)
        assertEquals(created, read, "the answer of a change is the outline view_get gives")
        assertTrue(read.contains("\ncards (each 240x128, x,y is the top-left corner):\n"), read)
        val cards = section(read, "cards")
        assertEquals(6, cards.size, read)
        assertTrue(cards.any { it.startsWith("- ${e["Web App"]} container \"Web App\" at ") }, read)
        assertTrue(cards.any { it.startsWith("- ${e["Shopper"]} person \"Shopper\" at ") }, read)

        val lines = section(read, "lines")
        assertTrue(lines.contains("- ${e["Web App"]} \"Web App\" -> ${e["Order Service"]} \"Order Service\" · places orders [relationship ${r["r2"]}]"), read)
        assertTrue(lines.contains("- ${e["Order Service"]} \"Order Service\" -> ${e["Orders DB"]} \"Orders DB\" · stores orders [derived from ${r["r3"]}]"), read)
        val viaComponent = "- ${e["Order Service"]} \"Order Service\" -> ${e["Payment Provider"]} \"Payment Provider\" · takes payments via [derived from ${r["r4"]}]"
        assertTrue(lines.contains(viaComponent), read)
        assertFalse(read.contains("\npending:"), "a section with nothing in it is left out: $read")
    }

    @Test
    fun `a derived line for several relationships says how many`() {
        val landscape = idOf(ok("view_create", "workspace" to ws, "kind" to "system_landscape", "name" to "Landscape"))
        val read = outline(landscape)
        assertTrue(read.startsWith("view $landscape v1 system_landscape \"Landscape\"\n"), "a landscape has no scope: $read")
        // Online Store -> Payment Provider is r7 directly; r4 hides behind it. Add a second relationship to see a count.
        ok("relationship_create", "workspace" to ws, "source" to e["Online Store"]!!, "target" to e["Payment Provider"]!!, "description" to "reports to")
        ok("relationship_create", "workspace" to ws, "source" to e["Order Service"]!!, "target" to e["Mail Service"]!!, "description" to "mails via")
        val again = outline(landscape)
        assertTrue(section(again, "lines").any { it.contains("\"Online Store\" -> ${e["Mail Service"]} \"Mail Service\" · mails via [derived from ") }, again)
        ok("relationship_create", "workspace" to ws, "source" to e["Web App"]!!, "target" to e["Mail Service"]!!, "description" to "sends mail")
        val many = section(outline(landscape), "lines").first { it.contains("\"Mail Service\"") }
        assertTrue(many.contains(" · 2 relationships [derived from "), many)
    }

    @Test
    fun `a line for a relationship without a description has no description part`() {
        val a = e["Support Agent"]!!
        val m = e["Mail Service"]!!
        ok("relationship_create", "workspace" to ws, "source" to a, "target" to m)
        val landscape = idOf(ok("view_create", "workspace" to ws, "kind" to "system_landscape", "name" to "Landscape"))
        val line = section(outline(landscape), "lines").first { it.startsWith("- $a ") && it.contains("\"Mail Service\"") }
        assertFalse(line.contains(" · "), line)
        assertTrue(line.startsWith("- $a \"Support Agent\" -> $m \"Mail Service\""), line)
    }

    @Test
    fun `a whole layout is set in one call`() {
        // These cards here, this line so, every other line automatic.
        val id = idOf(ok("view_create", "workspace" to ws, "kind" to "container", "scope" to e["Online Store"]!!, "name" to "Laid out"))
        val r2Line = "- ${e["Web App"]} \"Web App\" -> ${e["Order Service"]} \"Order Service\" · places orders [relationship ${r["r2"]}]"
        val web = e["Web App"]!!
        val orders = e["Order Service"]!!
        val laid = ok(
            "view_set_layout", "workspace" to ws, "view" to id,
            "positions" to listOf(mapOf("element" to web, "x" to 10, "y" to 20), mapOf("element" to orders, "x" to 400, "y" to 20)),
            "lines" to listOf(mapOf("relationship" to r["r2"]!!, "sourceSide" to "right", "sourceAt" to 75, "routing" to "orthogonal")),
        )
        assertEquals(listOf("- $web container \"Web App\" at 10,20", "- $orders container \"Order Service\" at 400,20"), section(laid, "cards"))
        assertTrue(section(laid, "lines").contains("$r2Line [sides right@75→auto] [routing orthogonal]"), laid)
        val plain = ok(
            "view_set_layout", "workspace" to ws, "view" to id,
            "positions" to listOf(mapOf("element" to web, "x" to 10, "y" to 20), mapOf("element" to orders, "x" to 400, "y" to 20)),
        )
        assertFalse(plain.contains("[sides "), plain)
        assertEquals(
            "routing",
            call(
                "view_set_layout", "workspace" to ws, "view" to id,
                "positions" to listOf(mapOf("element" to web, "x" to 10, "y" to 20)),
                "lines" to listOf(mapOf("relationship" to r["r2"]!!, "routing" to "wavy")),
            ).firstError(),
        )
    }

    @Test
    fun `what REST created an agent reads, and the reverse`() {
        val fromRest: String = given().contentType(ContentType.JSON)
            .body("""{"kind":"system_context","scope":"${e["Online Store"]}","name":"Made by REST"}""")
            .post(views).then().statusCode(201).extract().path("id")
        val read = outline(fromRest)
        assertTrue(read.startsWith("view $fromRest v1 system_context \"Made by REST\" scope=${e["Online Store"]} \"Online Store\"\n"), read)
        assertEquals(4, section(read, "cards").size, read)

        val fromMcp = idOf(ok("view_create", "workspace" to ws, "kind" to "component", "scope" to e["Order Service"]!!, "name" to "Made by MCP", "description" to "Seen by REST"))
        val over = rest(fromMcp)
        assertEquals("Made by MCP", over.getString("name"))
        assertEquals("Seen by REST", over.getString("description"))
        assertEquals("component", over.getString("kind"))
        assertEquals(e["Order Service"], over.getString("scope"))
        assertEquals(1, over.getInt("version"))
    }

    @Test
    fun `every tool`() {
        val id = createStore()
        val ordersDb = e["Orders DB"]!!

        // remove, then add back
        val removed = ok("view_remove_elements", "workspace" to ws, "view" to id, "elements" to listOf(ordersDb, e["Shopper"]!!))
        assertFalse(section(removed, "cards").any { it.contains("\"Orders DB\"") || it.contains("\"Shopper\"") }, removed)
        val added = ok("view_add_elements", "workspace" to ws, "view" to id, "elements" to listOf(ordersDb))
        assertTrue(section(added, "cards").any { it.startsWith("- $ordersDb container \"Orders DB\" at ") }, added)
        assertEquals(5, section(added, "cards").size, added)

        // move
        val moved = ok("view_move_elements", "workspace" to ws, "view" to id,
            "positions" to listOf(mapOf("element" to e["Web App"]!!, "x" to 1000, "y" to 600)))
        assertTrue(section(moved, "cards").contains("- ${e["Web App"]} container \"Web App\" at 1000,600"), moved)
        // a move only moves: the Shopper is no longer on the view and stays off
        val skipped = ok("view_move_elements", "workspace" to ws, "view" to id,
            "positions" to listOf(mapOf("element" to e["Shopper"]!!, "x" to 5, "y" to 5)))
        assertFalse(skipped.contains("\"Shopper\""), skipped)

        // arrange
        val arranged = ok("view_arrange", "workspace" to ws, "view" to id)
        assertFalse(arranged.contains("\"Web App\" at 1000,600"), arranged)

        // catch up: a new container fits and is offered
        element("container", "Audit Log", "parent" to e["Online Store"]!!)
        val pending = outline(id)
        assertTrue(section(pending, "pending").contains("- add: ${e["Audit Log"]} container \"Audit Log\""), pending)
        assertFalse(section(pending, "pending").any { it.startsWith("- add: ${e["Shopper"]} ") }, "a card taken off by hand is not offered again: $pending")
        val caught = ok("view_catch_up", "workspace" to ws, "view" to id, "add" to "accept")
        assertTrue(section(caught, "cards").any { it.startsWith("- ${e["Audit Log"]} container \"Audit Log\" at ") }, caught)
        assertFalse(caught.contains("\npending:"), caught)

        // set the sides of a line, keep one, put it back
        // the outline shows the sides that are stored at the end of the line, `auto` for one that is not
        val r2Line = "- ${e["Web App"]} \"Web App\" -> ${e["Order Service"]} \"Order Service\" · places orders [relationship ${r["r2"]}]"
        assertEquals(null to null, sidesOf(id, r["r2"]!!))
        val rightSet = ok("view_set_attachment", "workspace" to ws, "view" to id, "relationship" to r["r2"]!!, "sourceSide" to "right")
        assertEquals("right" to null, sidesOf(id, r["r2"]!!))
        assertTrue(section(rightSet, "lines").contains("$r2Line [sides right@50→auto]"), rightSet)
        val leftSet = ok("view_set_attachment", "workspace" to ws, "view" to id, "relationship" to r["r2"]!!, "targetSide" to "left")
        assertEquals("right" to "left", sidesOf(id, r["r2"]!!), "a side left out stays")
        assertTrue(section(leftSet, "lines").contains("$r2Line [sides right@50→left@50]"), leftSet)
        val sourceBack = ok("view_set_attachment", "workspace" to ws, "view" to id, "relationship" to r["r2"]!!, "sourceSide" to "")
        assertEquals(null to "left", sidesOf(id, r["r2"]!!))
        assertTrue(section(sourceBack, "lines").contains("$r2Line [sides auto→left@50]"), sourceBack)
        val bothBack = ok("view_set_attachment", "workspace" to ws, "view" to id, "relationship" to r["r2"]!!, "targetSide" to "")
        assertEquals(null to null, sidesOf(id, r["r2"]!!))
        assertTrue(section(bothBack, "lines").contains(r2Line), "a line with no side stored shows none: $bothBack")
        assertFalse(bothBack.contains("[sides "), bothBack)

        // a point is a side and how far along it; a routing is the line's own; each is kept when left out
        val pointed = ok(
            "view_set_attachment", "workspace" to ws, "view" to id, "relationship" to r["r2"]!!,
            "sourceSide" to "bottom", "sourceAt" to 25, "targetSide" to "top", "targetAt" to 100, "routing" to "straight",
        )
        assertTrue(section(pointed, "lines").contains("$r2Line [sides bottom@25→top@100] [routing straight]"), pointed)
        val curved = ok("view_set_attachment", "workspace" to ws, "view" to id, "relationship" to r["r2"]!!, "routing" to "curved")
        assertTrue(section(curved, "lines").contains("$r2Line [sides bottom@25→top@100] [routing curved]"), "the points stay: $curved")
        val unrouted = ok("view_set_attachment", "workspace" to ws, "view" to id, "relationship" to r["r2"]!!, "routing" to "")
        assertTrue(section(unrouted, "lines").contains("$r2Line [sides bottom@25→top@100]"), unrouted)
        assertFalse(unrouted.contains("[routing "), unrouted)
        assertEquals("sourceAt", call("view_set_attachment", "workspace" to ws, "view" to id, "relationship" to r["r2"]!!, "sourceAt" to 25).firstError())
        assertEquals("sourceAt", call("view_set_attachment", "workspace" to ws, "view" to id, "relationship" to r["r2"]!!, "sourceSide" to "left", "sourceAt" to 0).firstError())
        assertEquals("routing", call("view_set_attachment", "workspace" to ws, "view" to id, "relationship" to r["r2"]!!, "routing" to "wavy").firstError())

        // update
        val renamed = ok("view_update", "workspace" to ws, "view" to id, "version" to 1, "name" to "Renamed", "description" to "Some words")
        assertTrue(renamed.startsWith("view $id v2 container \"Renamed\" "), renamed)
        assertEquals("Some words", rest(id).getString("description"))
        ok("view_update", "workspace" to ws, "view" to id, "version" to 2, "description" to "")
        assertNull(rest(id).getString("description"))
        assertEquals("Renamed", rest(id).getString("name"))
        assertEquals(3, rest(id).getInt("version"))

        // list, with each filter
        val other = idOf(ok("view_create", "workspace" to ws, "kind" to "system_landscape", "name" to "Landscape"))
        fun listed(vararg filter: Pair<String, Any>): List<String> {
            val page = call("view_list", "workspace" to ws, *filter)
            assertFalse(page.error, page.text)
            return page.json["items"]!!.jsonArray.map { it.jsonObject["id"]!!.jsonPrimitive.content }
        }
        assertEquals(setOf(id, other), listed().toSet())
        assertEquals(listOf(id), listed("kind" to "container"))
        assertEquals(listOf(other), listed("kind" to "system_landscape"))
        assertEquals(listOf(id), listed("scope" to e["Online Store"]!!))
        assertEquals(setOf(id, other), listed("element" to e["Payment Provider"]!!).toSet())
        assertEquals(listOf(id), listed("element" to ordersDb))
        assertEquals(emptyList<String>(), listed("kind" to "component"))
        assertEquals(setOf(id, other), listed("kind" to "").toSet(), "a blank kind is absent, as in REST")
        assertEquals(setOf(id, other), listed("kind" to "  ").toSet(), "a blank kind is absent, as in REST")
        val paged = call("view_list", "workspace" to ws, "size" to 1, "page" to 2).json
        assertEquals(1, paged["items"]!!.jsonArray.size)
        assertEquals("2", paged["total"]!!.jsonPrimitive.content)

        // delete
        assertEquals("""{"deleted":"$id"}""", ok("view_delete", "workspace" to ws, "view" to id))
        assertEquals("not_found", call("view_get", "workspace" to ws, "view" to id).field("code"))
        given().get("$views/$id").then().statusCode(404)
    }

    @Test
    fun `catching up reads accept and dismiss, and nothing else`() {
        val id = createStore()
        element("container", "Audit Log", "parent" to e["Online Store"]!!)
        val bad = call("view_catch_up", "workspace" to ws, "view" to id, "add" to "maybe")
        assertTrue(bad.error, bad.text)
        assertEquals("validation_failed", bad.field("code"))
        assertEquals("add", bad.firstError())
        assertEquals("conflicts", call("view_catch_up", "workspace" to ws, "view" to id, "conflicts" to "dismiss").firstError())
        assertEquals("sourceSide", call("view_set_attachment", "workspace" to ws, "view" to id, "relationship" to r["r2"]!!, "sourceSide" to "middle").firstError())

        val dismissed = ok("view_catch_up", "workspace" to ws, "view" to id, "add" to "dismiss")
        assertFalse(dismissed.contains("\"Audit Log\""), dismissed)
        assertFalse(dismissed.contains("\npending:"), "dismissed, so not offered again: $dismissed")
    }

    @Test
    fun `the notice of a card that moved into another card reads as a conflict`() {
        val id = createStore()
        // Back Office is a card on the view already, and Orders DB moves into it.
        val orders = e["Orders DB"]!!
        ok("element_update", "workspace" to ws, "id" to orders, "version" to 1, "parent" to e["Back Office"]!!)
        val read = outline(id)
        assertTrue(section(read, "pending").contains("- conflict: $orders container \"Orders DB\" is now part of \"Back Office\", which is on this view"), read)
    }

    @Test
    fun `errors carry REST's codes`() {
        val id = createStore()
        val taken = call("view_create", "workspace" to ws, "kind" to "container", "scope" to e["Online Store"]!!, "name" to "STORE CONTAINERS")
        assertTrue(taken.error)
        assertEquals("name_taken", taken.field("code"))
        assertEquals("name", taken.firstError())

        val landscape = idOf(ok("view_create", "workspace" to ws, "kind" to "system_landscape", "name" to "Landscape"))
        val component = call("view_add_elements", "workspace" to ws, "view" to landscape, "elements" to listOf(e["Payment Client"]!!))
        assertTrue(component.error, component.text)
        assertEquals("validation_failed", component.field("code"))
        assertEquals("elements[0].element", component.firstError())

        assertEquals("kind", call("view_create", "workspace" to ws, "kind" to "deployment", "name" to "Odd").firstError())
        assertEquals("scope", call("view_create", "workspace" to ws, "kind" to "container", "name" to "No scope").firstError())
        assertEquals("kind", call("view_list", "workspace" to ws, "kind" to "odd").firstError())

        for (tool in listOf("view_get", "view_delete", "view_arrange")) {
            assertEquals("not_found", call(tool, "workspace" to ws, "view" to "missing").field("code"), tool)
        }
        assertEquals("not_found", call("view_set_attachment", "workspace" to ws, "view" to id, "relationship" to "missing", "sourceSide" to "top").field("code"))

        ok("view_update", "workspace" to ws, "view" to id, "version" to 1, "name" to "Winner")
        val stale = call("view_update", "workspace" to ws, "view" to id, "version" to 1, "name" to "Loser")
        assertTrue(stale.error)
        assertEquals("stale_version", stale.field("code"))
        assertEquals("Winner", stale.json["current"]!!.jsonObject["name"]!!.jsonPrimitive.content)
    }

    @Test
    fun `unknown arguments are rejected`() {
        val id = createStore()
        val result = call("view_get", "workspace" to ws, "view" to id, "extra" to "oops")
        assertTrue(result.error, result.text)
        assertEquals("validation_failed", result.field("code"))
        assertEquals("extra", result.firstError())
        // view_update takes no kind or scope: they cannot change
        assertEquals("kind", call("view_update", "workspace" to ws, "view" to id, "version" to 1, "kind" to "component").firstError())
        assertEquals(1, rest(id).getInt("version"))
    }

    @Test
    fun `the guide explains views`() {
        val guide = ok("modeling_guide")
        for (expected in listOf(
            "system_landscape", "system_context", "container", "component", "relationship_create", "view_create", "view_catch_up",
            "# Views (C4 diagrams)",
        )) {
            assertTrue(guide.contains(expected), "guide should mention $expected")
        }
        // only for a system context is the scope itself a primary element
        assertTrue(guide.contains("ends at the scope itself counts for nothing"), "a relationship of the scope itself fits nothing on a container or component view")
        assertTrue(guide.contains("the scope of a system_context is always a card"), "rule 2 names the exception of a system context")
        assertTrue(guide.indexOf("# The model (C4)") < guide.indexOf("# Views (C4 diagrams)"), "views come after the model")
        assertFalse(Regex("""\bruedi\b""").containsMatchIn(guide.substringAfter("# Views (C4 diagrams)")), "the brand is written with an uppercase R")
    }
}
