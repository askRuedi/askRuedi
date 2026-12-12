package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import io.restassured.path.json.JsonPath
import org.hamcrest.CoreMatchers.equalTo
import org.hamcrest.CoreMatchers.hasItems
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

/** What is on a view and where: adding, moving, removing, arranging, the notice and the sides of lines. */
@QuarkusTest
class ViewContentsApiTest {

    private lateinit var ws: String
    private val model get() = "/api/workspaces/$ws/model"
    private val views get() = "/api/workspaces/$ws/views"

    /** Element ids of the shop model by name, and relationship ids by r1 to r9. */
    private val e = mutableMapOf<String, String>()
    private val r = mutableMapOf<String, String>()

    /** The container view of Online Store each test starts from. */
    private lateinit var store: String

    @BeforeEach
    fun shop() {
        val key = "contents-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"View contents test","key":"$key"}""").then().statusCode(201)
        ws = key
        shopModel()
        store = view("container", e["Online Store"], "Store containers")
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

    /** Puts elements on [view] by name, each as `Name` or `Name@x,y`. */
    private fun place(view: String, vararg entries: String, move: Boolean = false) = put(
        "$view/elements",
        """{"elements":[${entries.joinToString(",") { entry ->
            val name = entry.substringBefore("@")
            val at = entry.substringAfter("@", "").takeIf { it.isNotEmpty() }?.split(",")
            """{"element":"${e[name] ?: name}"${at?.let { ""","x":${it[0]},"y":${it[1]}""" } ?: ""}}"""
        }}],"move":$move}""",
    )

    private fun placed(view: String, vararg entries: String, move: Boolean = false): JsonPath =
        place(view, *entries, move = move).then().statusCode(200).extract().jsonPath()

    private fun remove(view: String, vararg names: String) =
        given().queryParam("ids", names.joinToString(",") { e[it] ?: it }).delete("$view/elements")

    private fun catchUp(view: String, body: String) = post("$view/catch-up", body)

    private fun caughtUp(view: String, body: String): JsonPath = catchUp(view, body).then().statusCode(200).extract().jsonPath()

    private fun nameOf(id: String) = e.entries.first { it.value == id }.key

    /** The cards of a view by name, with their positions. */
    private fun cards(view: JsonPath): Map<String, Pair<Int, Int>> =
        view.getList<Map<String, Any>>("elements").associate { nameOf(it["element"] as String) to ((it["x"] as Int) to (it["y"] as Int)) }

    /** One list of `pending` by name, in the order the server gives. */
    private fun pending(view: JsonPath, which: String): List<String> = view.getList<String>("pending.$which").map { nameOf(it) }

    /** Moves an element in the model to another parent. */
    private fun moveInModel(kind: String, name: String, parent: String) {
        put("$model/$kind/${e[name]}", """{"name":"$name","parent":"${e[parent]}","version":1}""").then().statusCode(200)
    }

    private fun assertNoOverlap(view: JsonPath) {
        val cards = cards(view)
        for ((a, at) in cards) for ((b, bt) in cards) {
            if (a == b) continue
            val apart = at.first + 240 <= bt.first || bt.first + 240 <= at.first || at.second + 128 <= bt.second || bt.second + 128 <= at.second
            assertTrue(apart, "$a at $at and $b at $bt overlap")
        }
    }

    @Test
    fun `the model alone never alters a view`() {
        val before = read(store)
        element("containers", "Audit Log", ""","parent":"${e["Online Store"]}"""")
        val after = read(store)
        assertEquals(before.getList<Any>("elements"), after.getList<Any>("elements"))
        assertEquals(listOf("Audit Log"), pending(after, "add"))
        assertEquals(emptyList<String>(), pending(after, "remove"))
        assertEquals(emptyList<String>(), pending(after, "conflicts"))
    }

    @Test
    fun `accepting additions places them and moves nothing else`() {
        val before = cards(read(store))
        element("containers", "Audit Log", ""","parent":"${e["Online Store"]}"""")
        val after = caughtUp(store, """{"add":"accept"}""")
        val cards = cards(after)
        assertEquals(before, cards - "Audit Log")
        assertTrue("Audit Log" in cards)
        assertNoOverlap(after)
        assertEquals(emptyList<String>(), pending(after, "add"))
        assertEquals(emptyList<String>(), pending(read(store), "add"))
    }

    @Test
    fun `a body that decides nothing changes nothing, and an unknown decision is refused`() {
        element("containers", "Audit Log", ""","parent":"${e["Online Store"]}"""")
        assertEquals(listOf("Audit Log"), pending(caughtUp(store, "{}"), "add"))
        catchUp(store, """{"add":"maybe"}""").then().statusCode(400)
            .body("code", equalTo("validation_failed")).body("errors.field", hasItems("add"))
        catchUp(store, """{"remove":"later"}""").then().statusCode(400).body("errors.field", hasItems("remove"))
        catchUp(store, """{"colour":"red"}""").then().statusCode(400).body("code", equalTo("validation_failed"))
        assertEquals(listOf("Audit Log"), pending(read(store), "add"))
    }

    @Test
    fun `dismissed additions are not offered again`() {
        element("containers", "Audit Log", ""","parent":"${e["Online Store"]}"""")
        val after = caughtUp(store, """{"add":"dismiss"}""")
        assertFalse("Audit Log" in cards(after))
        assertEquals(emptyList<String>(), pending(after, "add"))
        assertEquals(emptyList<String>(), pending(read(store), "add"))
    }

    @Test
    fun `an element removed by hand is not offered again`() {
        val after = remove(store, "Web App").then().statusCode(200).extract().jsonPath()
        assertFalse("Web App" in cards(after))
        assertEquals(emptyList<String>(), pending(after, "add"))
        assertEquals(emptyList<String>(), pending(read(store), "add"))
        // Removing what is not on the view is no error.
        remove(store, "Web App", "Mail Service").then().statusCode(200)
    }

    @Test
    fun `a removal by hand is remembered even for what did not fit`() {
        placed(store, "Mail Service")
        remove(store, "Mail Service").then().statusCode(200)
        relationship("r10", "Web App", "Mail Service", "sends mail with")
        val view = read(store)
        assertFalse("Mail Service" in cards(view))
        assertFalse("Mail Service" in pending(view, "add"))
    }

    @Test
    fun `adding by hand what was removed by hand forgets the removal`() {
        remove(store, "Web App").then().statusCode(200)
        val back = placed(store, "Web App")
        assertTrue("Web App" in cards(back))
        assertNoOverlap(back)
        remove(store, "Web App").then().statusCode(200)
        val again = read(store)
        assertFalse("Web App" in cards(again))
        assertEquals(emptyList<String>(), pending(again, "add"))
    }

    @Test
    fun `what the rule put there and no longer fits is offered for removal`() {
        val second = view("container", e["Online Store"], "Store containers, again")
        given().delete("$model/relationships/${r["r1"]}").then().statusCode(204)
        assertEquals(listOf("Shopper"), pending(read(store), "remove"))

        val accepted = caughtUp(store, """{"remove":"accept"}""")
        assertFalse("Shopper" in cards(accepted))
        assertEquals(emptyList<String>(), pending(accepted, "remove"))
        assertFalse("Shopper" in pending(read(store), "add"))

        val dismissed = caughtUp(second, """{"remove":"dismiss"}""")
        assertTrue("Shopper" in cards(dismissed))
        assertEquals(emptyList<String>(), pending(dismissed, "remove"))
        assertEquals(emptyList<String>(), pending(read(second), "remove"))
    }

    @Test
    fun `what was added by hand is never questioned`() {
        val after = placed(store, "Mail Service")
        assertTrue("Mail Service" in cards(after))
        assertEquals(emptyList<String>(), pending(after, "remove"))
        assertEquals(emptyList<String>(), pending(read(store), "remove"))
    }

    @Test
    fun `a card left beside its own ancestor is a conflict`() {
        moveInModel("containers", "Orders DB", "Back Office")
        val view = read(store)
        assertEquals(listOf("Orders DB"), pending(view, "conflicts"))
        assertEquals(emptyList<String>(), pending(view, "remove"))
        assertTrue("Orders DB" in cards(view))

        val moved = placed(store, "Web App@2000,2000", move = true)
        assertEquals(2000 to 2000, cards(moved)["Web App"])

        catchUp(store, """{"conflicts":"dismiss"}""").then().statusCode(400)
            .body("code", equalTo("validation_failed")).body("errors.field", hasItems("conflicts"))
        assertTrue("Orders DB" in cards(read(store)))

        val accepted = caughtUp(store, """{"conflicts":"accept"}""")
        assertFalse("Orders DB" in cards(accepted))
        assertEquals(emptyList<String>(), pending(accepted, "conflicts"))
    }

    @Test
    fun `a card that now contains the scope is a conflict`() {
        val components = view("component", e["Order Service"], "Order Service components")
        placed(components, "Back Office")
        moveInModel("containers", "Order Service", "Back Office")
        assertEquals(listOf("Back Office"), pending(read(components), "conflicts"))
    }

    @Test
    fun `nothing is offered while its ancestor or something inside it is a card`() {
        element("containers", "SMTP Relay", ""","parent":"${e["Mail Service"]}"""")
        placed(store, "SMTP Relay")
        relationship("r10", "Web App", "Mail Service", "sends mail with")
        val view = read(store)
        assertTrue("SMTP Relay" in cards(view))
        assertFalse("Mail Service" in pending(view, "add"))
    }

    @Test
    fun `what may be put on a view`() {
        fun refused(view: String, entry: String, message: String? = null) {
            val response = place(view, entry).then().statusCode(400)
                .body("code", equalTo("validation_failed")).body("errors.field", hasItems("elements[0].element"))
            if (message != null) response.body("errors.message", hasItems(message))
        }
        val env = id("$model/deployment-environments", """{"name":"Live"}""")
        e["AWS"] = id("$model/deployment-nodes", """{"name":"AWS","environment":"$env"}""")
        val landscape = view("system_landscape", null, "Landscape")
        val components = view("component", e["Order Service"], "Order Service components")

        refused(store, "Checkout Controller")
        refused(store, "AWS")
        refused(store, "no-such-element")
        refused(store, "Online Store", "Online Store is the scope of this container diagram, which is drawn as its frame.")
        refused(store, "Admin UI", "Admin UI is part of Back Office, which is already on this view.")
        refused(landscape, "Web App", "A system landscape cannot show a container.")
        element("components", "Cart", ""","parent":"${e["Web App"]}"""")
        refused(components, "Cart", "Cart is part of Web App, which is already on this view.")
        refused(components, "Online Store","Online Store contains the scope of this component diagram, which is drawn as its frame.")
        refused(components, "Order Service")

        // One bad entry among good ones stores nothing, and the error names the entry.
        val before = read(store).getList<Any>("elements")
        place(store, "Mail Service", "Support Agent", "Checkout Controller").then().statusCode(400)
            .body("errors.field", hasItems("elements[2].element"))
        assertEquals(before, read(store).getList<Any>("elements"))

        // New entries are checked against each other too.
        remove(store, "Back Office").then().statusCode(200)
        place(store, "Back Office", "Admin UI").then().statusCode(400)
            .body("errors.field", hasItems("elements[1].element"))
            .body("errors.message", hasItems("Admin UI is part of Back Office, which is already on this view."))
        assertFalse("Back Office" in cards(read(store)))
    }

    @Test
    fun `the scope of a system context stays on it`() {
        val context = view("system_context", e["Online Store"], "Store context")
        remove(context, "Online Store").then().statusCode(400)
            .body("code", equalTo("validation_failed")).body("errors.field", hasItems("ids"))
        assertTrue("Online Store" in cards(read(context)))
    }

    @Test
    fun `moving stores whole numbers and returns them`() {
        val moved = placed(store, "Web App@1001,-40")
        assertEquals(1001 to -40, cards(moved)["Web App"])
        assertEquals(1001 to -40, cards(read(store))["Web App"])
        put("$store/elements", """{"elements":[{"element":"${e["Web App"]}","x":10}]}""").then().statusCode(400)
            .body("code", equalTo("validation_failed")).body("errors.field", hasItems("elements[0].y"))
        put("$store/elements", """{"elements":[{"element":"${e["Web App"]}","x":10.5,"y":3}]}""").then().statusCode(400)
        assertEquals(1001 to -40, cards(read(store))["Web App"])
    }

    @Test
    fun `a move for a card that is gone is skipped`() {
        remove(store, "Shopper").then().statusCode(200)
        val after = placed(store, "Shopper@0,0", "Web App@700,900", move = true)
        assertEquals(700 to 900, cards(after)["Web App"])
        assertFalse("Shopper" in cards(after))
        assertFalse("Shopper" in cards(read(store)))
    }

    @Test
    fun `arranging anew leaves no overlap and the version alone`() {
        val before = read(store)
        val orderService = cards(before).getValue("Order Service")
        placed(store, "Web App@${orderService.first},${orderService.second}", "Shopper@${orderService.first},${orderService.second}")
        val arranged = post("$store/arrange", "").then().statusCode(200).extract().jsonPath()
        assertNoOverlap(arranged)
        assertEquals(cards(before).keys, cards(arranged).keys)
        assertEquals(1, arranged.getInt("version"))
        assertEquals(before.getString("updatedAt"), arranged.getString("updatedAt"))
    }

    @Test
    fun `sides are stored per view and relationship`() {
        val other = view("container", e["Online Store"], "Store containers, again")
        fun line(view: JsonPath, relationship: String) =
            view.getList<Map<String, Any?>>("lines").first { it["relationships"] == listOf(relationship) }

        val set = put("$store/relationships/${r["r2"]}", """{"sourceSide":"bottom","targetSide":"top"}""")
            .then().statusCode(200).extract().jsonPath()
        assertEquals("bottom", line(set, r["r2"]!!)["sourceSide"])
        assertEquals("top", line(set, r["r2"]!!)["targetSide"])
        assertEquals("bottom", line(read(store), r["r2"]!!)["sourceSide"])
        assertNull(line(read(other), r["r2"]!!)["sourceSide"])
        assertNull(line(read(other), r["r2"]!!)["targetSide"])

        val one = put("$store/relationships/${r["r2"]}", """{"sourceSide":"left"}""").then().statusCode(200).extract().jsonPath()
        assertEquals("left", line(one, r["r2"]!!)["sourceSide"])
        assertNull(line(one, r["r2"]!!)["targetSide"])
        val cleared = put("$store/relationships/${r["r2"]}", """{"sourceSide":null,"targetSide":null}""")
            .then().statusCode(200).extract().jsonPath()
        assertNull(line(cleared, r["r2"]!!)["sourceSide"])
        assertNull(line(cleared, r["r2"]!!)["targetSide"])

        put("$store/relationships/${r["r2"]}", """{"sourceSide":"middle"}""").then().statusCode(400)
            .body("code", equalTo("validation_failed")).body("errors.field", hasItems("sourceSide"))
        put("$store/relationships/no-such-relationship", """{"sourceSide":"top"}""").then().statusCode(404)
            .body("code", equalTo("not_found"))

        put("$store/relationships/${r["r2"]}", """{"sourceSide":"bottom","targetSide":"top"}""").then().statusCode(200)
        given().delete("$model/relationships/${r["r2"]}").then().statusCode(204)
        relationship("r2", "Web App", "Order Service", "places orders")
        val recreated = line(read(store), r["r2"]!!)
        assertNull(recreated["sourceSide"])
        assertNull(recreated["targetSide"])
    }

    @Test
    fun `a line attaches at one of sixteen points and runs its own way`() {
        val path = "$store/relationships/${r["r2"]}"
        fun line(view: JsonPath) = view.getList<Map<String, Any?>>("lines").first { it["relationships"] == listOf(r["r2"]) }

        val set = put(path, """{"sourceSide":"bottom","sourceAt":25,"targetSide":"top","targetAt":100,"routing":"straight"}""")
            .then().statusCode(200).extract().jsonPath()
        assertEquals(25, line(set)["sourceAt"])
        assertEquals(100, line(set)["targetAt"])
        assertEquals("straight", line(read(store))["routing"])

        // A side without a percentage is its middle; what the call leaves out is automatic again.
        val middle = put(path, """{"sourceSide":"left"}""").then().statusCode(200).extract().jsonPath()
        assertEquals(50, line(middle)["sourceAt"])
        assertNull(line(middle)["targetAt"])
        assertNull(line(middle)["routing"])

        // A routing needs no point.
        val routed = put(path, """{"routing":"curved"}""").then().statusCode(200).extract().jsonPath()
        assertEquals("curved", line(routed)["routing"])
        assertNull(line(routed)["sourceSide"])

        // The corners belong to the top and the bottom side: sixteen points, none with two names.
        put(path, """{"sourceSide":"left","sourceAt":0}""").then().statusCode(400).body("errors.field", hasItems("sourceAt"))
        put(path, """{"sourceSide":"top","sourceAt":10}""").then().statusCode(400).body("errors.field", hasItems("sourceAt"))
        put(path, """{"targetAt":25}""").then().statusCode(400).body("errors.field", hasItems("targetAt"))
        put(path, """{"routing":"wavy"}""").then().statusCode(400).body("errors.field", hasItems("routing"))
        assertEquals("curved", line(read(store))["routing"])
    }

    @Test
    fun `a layout puts a view back as it was`() {
        fun layout(view: JsonPath, lines: String) =
            """{"elements":[${view.getList<Map<String, Any?>>("elements").joinToString(",") { """{"element":"${it["element"]}","x":${it["x"]},"y":${it["y"]}}""" }}],"lines":[$lines]}"""
        fun line(view: JsonPath) = view.getList<Map<String, Any?>>("lines").first { it["relationships"] == listOf(r["r2"]) }
        val attached = """{"relationship":"${r["r2"]}","sourceSide":"bottom","sourceAt":75,"targetSide":"top","targetAt":0,"routing":"orthogonal"}"""

        placed(store, "Web App@10,20", move = true)
        val before = read(store)
        val saved = layout(before, attached)

        // Everything changes: a card goes, another comes, the rest moves, the line is automatic.
        remove(store, "Web App").then().statusCode(200)
        placed(store, "Mail Service")
        post("$store/arrange", "").then().statusCode(200)

        val back = put("$store/layout", saved).then().statusCode(200).extract().jsonPath()
        assertEquals(cards(before), cards(back))
        assertEquals(75, line(back)["sourceAt"])
        assertEquals("top", line(back)["targetSide"])
        assertEquals("orthogonal", line(read(store))["routing"])
        // What the layout left out went as by hand: it is not offered again.
        assertFalse(back.getList<String>("pending.add").contains(e["Mail Service"]))

        // A line the layout does not name is automatic; a relationship the model no longer has is skipped.
        val plain = put("$store/layout", layout(before, """{"relationship":"gone","sourceSide":"top"}""")).then().statusCode(200).extract().jsonPath()
        assertNull(line(plain)["sourceSide"])
        assertNull(line(plain)["routing"])

        // Nothing is stored unless every entry is fine.
        val unfit = """{"elements":[{"element":"${e["Checkout Controller"]}","x":0,"y":0}]}"""
        put("$store/layout", unfit).then().statusCode(400).body("code", equalTo("validation_failed"))
        put("$store/layout", layout(before, """{"relationship":"${r["r2"]}","sourceSide":"left","sourceAt":100}"""))
            .then().statusCode(400).body("errors.field", hasItems("lines[0].sourceAt"))
        val twice = before.getList<Map<String, Any?>>("elements").first()["element"]
        put("$store/layout", """{"elements":[{"element":"$twice","x":0,"y":0},{"element":"$twice","x":9,"y":9}]}""").then().statusCode(400)
        assertEquals(cards(before), cards(read(store)))
        assertEquals(1, read(store).getInt("version"))

        // The scope of a system context stays on it.
        val context = view("system_context", e["Online Store"], "Store context")
        put("$context/layout", """{"elements":[]}""").then().statusCode(400).body("errors.field", hasItems("elements"))
    }

    @Test
    fun `contents never touch the version`() {
        val before = read(store)
        element("containers", "Audit Log", ""","parent":"${e["Online Store"]}"""")
        placed(store, "Mail Service")
        placed(store, "Web App@10,20", move = true)
        remove(store, "Mail Service").then().statusCode(200)
        post("$store/arrange", "").then().statusCode(200)
        caughtUp(store, """{"add":"accept"}""")
        put("$store/relationships/${r["r2"]}", """{"sourceSide":"bottom"}""").then().statusCode(200)
        val after = read(store)
        assertEquals(1, after.getInt("version"))
        assertEquals(before.getString("updatedAt"), after.getString("updatedAt"))
    }

    @Test
    fun `the contents of a view of one workspace are not reachable through another`() {
        val other = "/api/workspaces/no-such-workspace/views/${store.substringAfterLast("/")}"
        put("$other/elements", """{"elements":[]}""").then().statusCode(404)
        given().post("$store-missing/arrange").then().statusCode(404)
    }
}
