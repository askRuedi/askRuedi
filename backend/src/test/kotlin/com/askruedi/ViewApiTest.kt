package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import io.restassured.path.json.JsonPath
import org.hamcrest.CoreMatchers.equalTo
import org.hamcrest.CoreMatchers.hasItems
import org.hamcrest.Matchers.empty
import org.hamcrest.Matchers.hasSize
import org.hamcrest.Matchers.nullValue
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

@QuarkusTest
class ViewApiTest {

    private lateinit var ws: String
    private val model get() = "/api/workspaces/$ws/model"
    private val views get() = "/api/workspaces/$ws/views"

    /** Element ids of the shop model by name, and relationship ids by r1 to r9. */
    private val e = mutableMapOf<String, String>()
    private val r = mutableMapOf<String, String>()

    @BeforeEach
    fun shop() {
        ws = newWorkspace()
        shopModel(ws, e, r)
    }

    private fun newWorkspace(): String {
        val key = "view-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"View test","key":"$key"}""").then().statusCode(201)
        return key
    }

    private fun post(path: String, body: String) = given().contentType(ContentType.JSON).body(body).post(path)
    private fun put(path: String, body: String) = given().contentType(ContentType.JSON).body(body).put(path)
    private fun id(path: String, body: String): String = post(path, body).then().statusCode(201).extract().path("id")

    /** The shop model of the plan, built through REST: the elements by name and the relationships r1 to r9. */
    private fun shopModel(workspace: String, elements: MutableMap<String, String>, relationships: MutableMap<String, String>) {
        val base = "/api/workspaces/$workspace/model"
        fun element(kind: String, name: String, extra: String = "") {
            elements[name] = id("$base/$kind", """{"name":"$name"$extra}""")
        }
        element("people", "Shopper", ""","external":true""")
        element("people", "Support Agent")
        element("software-systems", "Online Store")
        element("containers", "Web App", ""","parent":"${elements["Online Store"]}"""")
        element("containers", "Order Service", ""","parent":"${elements["Online Store"]}"""")
        element("containers", "Orders DB", ""","parent":"${elements["Online Store"]}"""")
        element("components", "Checkout Controller", ""","parent":"${elements["Order Service"]}"""")
        element("components", "Payment Client", ""","parent":"${elements["Order Service"]}"""")
        element("software-systems", "Back Office")
        element("containers", "Admin UI", ""","parent":"${elements["Back Office"]}"""")
        element("software-systems", "Payment Provider", ""","external":true""")
        element("software-systems", "Mail Service", ""","external":true""")
        fun relationship(name: String, source: String, target: String, description: String) {
            relationships[name] = id(
                "$base/relationships",
                """{"source":"${elements[source]}","target":"${elements[target]}","description":"$description"}""",
            )
        }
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

    private fun create(kind: String, scope: String?, name: String) =
        post(views, """{"kind":"$kind",${scope?.let { """"scope":"$it",""" } ?: ""}"name":"$name"}""")

    private fun created(kind: String, scope: String?, name: String): JsonPath =
        create(kind, scope, name).then().statusCode(201).extract().jsonPath()

    private fun names(view: JsonPath): Set<String> {
        val byId = e.entries.associate { it.value to it.key }
        return view.getList<String>("elements.element").map { byId.getValue(it) }.toSet()
    }

    /** The lines of a view as "Source -> Target [direct|derived]". */
    private fun lines(view: JsonPath): Set<String> {
        val byId = e.entries.associate { it.value to it.key }
        return view.getList<Map<String, Any>>("lines").map {
            "${byId.getValue(it["source"] as String)} -> ${byId.getValue(it["target"] as String)} [${if (it["derived"] == true) "derived" else "direct"}]"
        }.toSet()
    }

    @Test
    fun `creating a container view puts on it what fits and arranges it`() {
        val response = create("container", e["Online Store"], "Store containers").then().statusCode(201).extract().jsonPath()
        assertEquals(
            setOf("Web App", "Order Service", "Orders DB", "Shopper", "Payment Provider", "Back Office"),
            names(response),
        )
        assertEquals(240, response.getInt("cardWidth"))
        assertEquals(128, response.getInt("cardHeight"))
        val cards = response.getList<Map<String, Int>>("elements")
        assertEquals(6, cards.size)
        for (a in cards) for (b in cards) {
            if (a === b) continue
            val apart = a.getValue("x") + 240 <= b.getValue("x") || b.getValue("x") + 240 <= a.getValue("x") ||
                a.getValue("y") + 128 <= b.getValue("y") || b.getValue("y") + 128 <= a.getValue("y")
            assertTrue(apart, "cards $a and $b overlap")
        }
        val order = cards.map { Triple(it.getValue("y"), it.getValue("x"), "") }
        assertEquals(order.sortedWith(compareBy({ it.first }, { it.second })), order)

        assertEquals(5, response.getList<Any>("lines").size)
        assertEquals(3, response.getList<Map<String, Any>>("lines").count { it["derived"] == true })
        assertEquals(
            setOf(
                "Shopper -> Web App [direct]", "Web App -> Order Service [direct]",
                "Order Service -> Orders DB [derived]", "Order Service -> Payment Provider [derived]",
                "Back Office -> Order Service [derived]",
            ),
            lines(response),
        )
        assertEquals(emptyList<String>(), response.getList<String>("pending.add"))
        assertEquals(emptyList<String>(), response.getList<String>("pending.remove"))
        assertEquals(emptyList<String>(), response.getList<String>("pending.conflicts"))
        assertEquals(1, response.getInt("version"))
        assertEquals("container", response.getString("kind"))
        assertEquals(e["Online Store"], response.getString("scope"))
        assertEquals(ws, response.getString("workspace"))
        assertEquals(response.getString("createdAt"), response.getString("updatedAt"))

        val line = response.getList<Map<String, Any>>("lines").first { it["derived"] == false && it["source"] == e["Shopper"] }
        assertEquals(r["r1"], line["id"])
        assertEquals(listOf(r["r1"]), line["relationships"])
        assertEquals(null, line["sourceSide"])
    }

    @Test
    fun `each kind is created with what fits`() {
        val landscape = created("system_landscape", null, "Landscape")
        assertEquals(setOf("Shopper", "Support Agent", "Online Store", "Back Office", "Payment Provider", "Mail Service"), names(landscape))
        assertEquals(
            setOf(
                "Online Store -> Payment Provider [direct]", "Shopper -> Online Store [derived]",
                "Support Agent -> Back Office [derived]", "Back Office -> Online Store [derived]",
            ),
            lines(landscape),
        )
        assertEquals(listOf(r["r7"]), landscape.getList<Map<String, Any>>("lines").first { it["derived"] == false }["relationships"])

        val context = created("system_context", e["Online Store"], "Store context")
        assertEquals(setOf("Online Store", "Shopper", "Payment Provider", "Back Office"), names(context))
        assertEquals(
            setOf("Online Store -> Payment Provider [direct]", "Shopper -> Online Store [derived]", "Back Office -> Online Store [derived]"),
            lines(context),
        )

        val components = created("component", e["Order Service"], "Order Service components")
        assertEquals(setOf("Checkout Controller", "Payment Client", "Orders DB", "Web App", "Payment Provider"), names(components))
        assertEquals(
            setOf(
                "Checkout Controller -> Orders DB [direct]", "Payment Client -> Payment Provider [direct]",
                "Checkout Controller -> Payment Client [direct]", "Web App -> Checkout Controller [direct]",
            ),
            lines(components),
        )
    }

    @Test
    fun `a view of a system with nothing in it is empty and still a view`() {
        val lonely = id("$model/software-systems", """{"name":"Lonely System"}""")
        val containers = created("container", lonely, "Lonely containers")
        assertEquals(emptyList<Any>(), containers.getList<Any>("elements"))
        assertEquals(emptyList<Any>(), containers.getList<Any>("lines"))
        assertEquals(1, containers.getInt("version"))
        val context = created("system_context", lonely, "Lonely context")
        assertEquals(listOf(lonely), context.getList<String>("elements.element"))
        assertEquals(emptyList<Any>(), context.getList<Any>("lines"))
        given().get("$views/${containers.getString("id")}").then().statusCode(200).body("elements", empty<Any>())
    }

    @Test
    fun `kind and scope must agree`() {
        val other = newWorkspace()
        val foreign = id("/api/workspaces/$other/model/software-systems", """{"name":"Stranger"}""")
        val cases = listOf(
            Triple("system_landscape", e["Online Store"], "scope"),
            Triple("system_context", null, "scope"),
            Triple("container", null, "scope"),
            Triple("container", e["Web App"], "scope"),
            Triple("component", e["Online Store"], "scope"),
            Triple("component", null, "scope"),
            Triple("system_context", e["Shopper"], "scope"),
            Triple("system_context", foreign, "scope"),
            Triple("container", "no-such-element", "scope"),
        )
        for ((kind, scope, field) in cases) {
            create(kind, scope, "Bad $kind").then().statusCode(400)
                .body("code", equalTo("validation_failed")).body("errors.field", hasItems(field))
        }
        create("deployment", null, "Unknown kind").then().statusCode(400).body("code", equalTo("validation_failed"))
        post(views, """{"scope":"${e["Online Store"]}","name":"No kind"}""").then().statusCode(400)
            .body("code", equalTo("validation_failed")).body("errors.field", hasItems("kind"))
        given().get(views).then().statusCode(200).body("total", equalTo(0))
    }

    @Test
    fun `names are unique among the views of a workspace`() {
        created("system_landscape", null, "Online Store")
        create("system_landscape", null, " online store ").then().statusCode(409)
            .contentType("application/problem+json").body("code", equalTo("name_taken")).body("errors.field", hasItems("name"))
        val other = newWorkspace()
        post("/api/workspaces/$other/views", """{"kind":"system_landscape","name":"Online Store"}""").then().statusCode(201)

        create("system_landscape", null, "   ").then().statusCode(400).body("errors.field", hasItems("name"))
        create("system_landscape", null, "n".repeat(256)).then().statusCode(400).body("errors.field", hasItems("name"))
        create("system_landscape", null, "n".repeat(255)).then().statusCode(201)
        post(views, """{"kind":"system_landscape","name":"Long text","description":"${"d".repeat(2001)}"}""").then().statusCode(400)
            .body("errors.field", hasItems("description"))
        post(views, """{"kind":"system_landscape","name":"Long text","description":"${"d".repeat(2000)}"}""").then().statusCode(201)
            .body("description", equalTo("d".repeat(2000)))
        post(views, """{"kind":"system_landscape"}""").then().statusCode(400).body("errors.field", hasItems("name"))
    }

    @Test
    fun `renaming needs the version and cannot change kind or scope`() {
        val view = created("container", e["Online Store"], "Store containers")
        val path = "$views/${view.getString("id")}"
        put(path, """{"name":"Online Store: containers","description":"What runs","version":1}""").then().statusCode(200)
            .body("name", equalTo("Online Store: containers")).body("description", equalTo("What runs")).body("version", equalTo(2))
            .body("elements", hasSize<Any>(6)).body("lines", hasSize<Any>(5))
        put(path, """{"name":"Again","version":1}""").then().statusCode(409).contentType("application/problem+json")
            .body("code", equalTo("stale_version")).body("current.version", equalTo(2))
            .body("current.name", equalTo("Online Store: containers"))
        put(path, """{"name":"No version"}""").then().statusCode(400).body("errors.field", hasItems("version"))
        put(path, """{"name":"Other kind","kind":"component","version":2}""").then().statusCode(400)
            .body("code", equalTo("validation_failed")).body("errors.field", hasItems("kind"))
        put(path, """{"name":"Other scope","scope":"${e["Order Service"]}","version":2}""").then().statusCode(400)
            .body("errors.field", hasItems("scope"))
        put(path, """{"name":"Other id","id":"someone-else","version":2}""").then().statusCode(400).body("errors.field", hasItems("id"))
        put(path, """{"name":"Other workspace","workspace":"nowhere","version":2}""").then().statusCode(400)
            .body("errors.field", hasItems("workspace"))
        put(path, """{"name":"  ","version":2}""").then().statusCode(400).body("errors.field", hasItems("name"))
        put(path, """{"version":2}""").then().statusCode(400).body("errors.field", hasItems("name"))

        val record = given().get(path).then().statusCode(200).extract().asString()
        assertEquals(2, JsonPath.from(record).getInt("version"))
        put(path, record.replaceFirst("\"name\":\"Online Store: containers\"", "\"name\":\"Renamed\"")).then().statusCode(200)
            .body("name", equalTo("Renamed")).body("version", equalTo(3)).body("description", equalTo("What runs"))
        // Sending the answer back as it is keeps the name, and clears nothing it still carries.
        put(path, given().get(path).then().extract().asString()).then().statusCode(200).body("version", equalTo(4))

        created("system_landscape", null, "Taken")
        put(path, """{"name":"taken","version":4}""").then().statusCode(409).body("code", equalTo("name_taken"))
        put(path, """{"name":"Renamed","description":"","version":4}""").then().statusCode(200).body("description", nullValue())
        put("$views/no-such-view", """{"name":"X","version":1}""").then().statusCode(404).body("code", equalTo("not_found"))
    }

    @Test
    fun `the list filters and pages`() {
        created("system_landscape", null, "Landscape")
        created("system_context", e["Online Store"], "Store context")
        created("container", e["Online Store"], "Store containers")
        created("component", e["Order Service"], "Order Service components")
        created("container", e["Back Office"], "Back Office containers")

        fun listed(vararg query: Pair<String, Any>): List<String> =
            given().queryParams(query.toMap()).get(views).then().statusCode(200).extract().jsonPath().getList("items.name")

        assertEquals(
            listOf("Back Office containers", "Landscape", "Order Service components", "Store containers", "Store context"),
            listed(),
        )
        assertEquals(listOf("Store context", "Store containers", "Order Service components", "Landscape", "Back Office containers"), listed("sort" to "name,desc"))
        assertEquals(listOf("Back Office containers", "Store containers"), listed("kind" to "container"))
        assertEquals(listOf("Store containers", "Store context"), listed("scope" to e.getValue("Online Store")))
        // A view that shows the element, and a view scoped to it.
        assertEquals(listOf("Order Service components", "Store containers"), listed("element" to e.getValue("Order Service")))
        assertEquals(
            listOf("Landscape", "Order Service components", "Store containers", "Store context"),
            listed("element" to e.getValue("Payment Provider")),
        )
        // Back Office containers shows Online Store too: Order Service, which Admin UI reads from, is shown as its system.
        assertEquals(
            listOf("Back Office containers", "Landscape", "Store containers", "Store context"),
            listed("element" to e.getValue("Online Store")),
        )
        assertEquals(listOf("Store context"), listed("q" to "CONTEXT"))
        assertEquals(listOf("Store containers"), listed("q" to "store", "kind" to "container"))
        assertEquals(emptyList<String>(), listed("q" to "nothing like it"))

        val first = given().queryParam("size", 1).get(views).then().statusCode(200)
            .body("total", equalTo(5)).body("size", equalTo(1)).body("page", equalTo(1)).body("items", hasSize<Any>(1))
            .extract().jsonPath()
        assertEquals("Back Office containers", first.getString("items[0].name"))
        assertEquals("Landscape", given().queryParams(mapOf("size" to 1, "page" to 2)).get(views).then().extract().path("items[0].name"))
        val ids = given().get(views).then().extract().jsonPath().getList<String>("items.id")
        assertEquals(2, given().queryParam("ids", "${ids[0]},${ids[3]}").get(views).then().extract().jsonPath().getList<Any>("items").size)

        // The list gives views without their contents.
        given().get(views).then().body("items[0].elements", nullValue()).body("items[0].lines", nullValue())
            .body("items[0].kind", equalTo("container")).body("items[0].version", equalTo(1))
        given().queryParam("kind", "deployment").get(views).then().statusCode(400).body("errors.field", hasItems("kind"))
        given().queryParam("sort", "scope").get(views).then().statusCode(400)
        given().queryParam("size", 0).get(views).then().statusCode(400)
    }

    @Test
    fun `a view follows the model without being touched`() {
        val view = created("container", e["Online Store"], "Store containers")
        val path = "$views/${view.getString("id")}"
        val before = given().get(path).then().statusCode(200).extract().jsonPath()
        assertEquals(5, before.getList<Any>("lines").size)

        val added = id(
            "$model/relationships",
            """{"source":"${e["Orders DB"]}","target":"${e["Payment Provider"]}","description":"exports"}""",
        )
        val after = given().get(path).then().statusCode(200).extract().jsonPath()
        assertEquals(6, after.getList<Any>("lines").size)
        assertEquals(before.getString("version"), after.getString("version"))
        assertEquals(before.getString("updatedAt"), after.getString("updatedAt"))
        assertEquals(before.getList<Any>("elements"), after.getList<Any>("elements"))
        val line = after.getList<Map<String, Any>>("lines").first { it["id"] == added }
        assertEquals(e["Orders DB"], line["source"])
        assertEquals(e["Payment Provider"], line["target"])
        assertEquals(false, line["derived"])
        assertEquals(listOf(added), line["relationships"])
        // The two lines Orders DB sends and Order Service sends stay apart: one is direct, the other derived.
        assertEquals(1, after.getList<Map<String, Any>>("lines").count { it["target"] == e["Payment Provider"] && it["derived"] == true })
    }

    @Test
    fun `deleting a view leaves the model alone`() {
        val view = created("container", e["Online Store"], "Store containers")
        val path = "$views/${view.getString("id")}"
        given().delete(path).then().statusCode(204)
        given().get(path).then().statusCode(404).body("code", equalTo("not_found"))
        given().delete(path).then().statusCode(404)
        given().get(views).then().body("total", equalTo(0))
        given().queryParam("size", 1).get("$model/software-systems").then().body("total", equalTo(4))
        given().queryParam("size", 1).get("$model/containers").then().body("total", equalTo(4))
        given().queryParam("size", 1).get("$model/relationships").then().body("total", equalTo(9))
        // The name is free again.
        created("container", e["Online Store"], "Store containers")
    }

    @Test
    fun `a view goes with the element it is scoped to`() {
        val view = created("container", e["Online Store"], "Store containers")
        val kept = created("system_landscape", null, "Landscape")
        given().delete("$model/software-systems/${e["Online Store"]}").then().statusCode(204)
        given().get("$views/${view.getString("id")}").then().statusCode(404)
        given().get("$views/${kept.getString("id")}").then().statusCode(200)
            .body("elements", hasSize<Any>(5)).body("lines", hasSize<Any>(1))
    }

    @Test
    fun `unknown fields are rejected`() {
        post(views, """{"kind":"system_landscape","name":"Landscape","colour":"red"}""").then().statusCode(400)
            .body("code", equalTo("validation_failed"))
        val view = created("system_landscape", null, "Landscape")
        put("$views/${view.getString("id")}", """{"name":"Landscape","version":1,"colour":"red"}""").then().statusCode(400)
            .body("code", equalTo("validation_failed"))
        given().get(views).then().body("total", equalTo(1))
    }

    @Test
    fun `a view of one workspace is not reachable through another`() {
        val view = created("system_landscape", null, "Landscape")
        val other = newWorkspace()
        given().get("/api/workspaces/$other/views/${view.getString("id")}").then().statusCode(404)
        put("/api/workspaces/$other/views/${view.getString("id")}", """{"name":"Mine","version":1}""").then().statusCode(404)
        given().delete("/api/workspaces/$other/views/${view.getString("id")}").then().statusCode(404)
        given().get("/api/workspaces/no-such-workspace/views").then().statusCode(404)
        given().get(views).then().body("total", equalTo(1))
    }
}
