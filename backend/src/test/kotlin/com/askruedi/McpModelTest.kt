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

/** The model beyond people and software systems, as an agent reaches it. */
@QuarkusTest
class McpModelTest {

    private lateinit var ws: String
    private val model get() = "/api/workspaces/$ws/model"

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

    private fun create(kind: String, name: String, vararg more: Pair<String, Any>): String {
        val result = call("element_create", "workspace" to ws, "kind" to kind, "name" to name, *more)
        assertFalse(result.error, result.text)
        return result.field("id")
    }

    private fun create2(kind: String, name: String, vararg more: Pair<String, Any>): Result =
        call("element_create", "workspace" to ws, "kind" to kind, "name" to name, *more)

    private fun relate(source: String, target: String, vararg more: Pair<String, Any>): Result =
        call("relationship_create", "workspace" to ws, "source" to source, "target" to target, *more)

    @BeforeEach
    fun workspace() {
        ws = "mcpm-${UUID.randomUUID().toString().take(8)}"
        assertFalse(call("workspace_create", "name" to "MCP model test", "key" to ws).error)
    }

    @Test
    fun `a container created over MCP shows in the outline under its system`() {
        val sys = create("software_system", "Online Store")
        val web = call("element_create", "workspace" to ws, "kind" to "container", "name" to "Web App",
            "technology" to "React", "parent" to sys)
        assertFalse(web.error, web.text)
        assertEquals(sys, web.field("parent"))
        val basket = create("component", "Basket", "parent" to web.field("id"), "description" to "Holds the order")

        val outline = call("model_outline", "workspace" to ws).text
        assertTrue(outline.contains("software_system (1)"), outline)
        assertTrue(outline.contains("\n- Online Store [internal] id=$sys version=1 | NO DESCRIPTION"), outline)
        assertTrue(outline.contains("\n  - container Web App [React] id=${web.field("id")} version=1 | NO DESCRIPTION"), outline)
        assertTrue(outline.contains("\n    - component Basket [NO TECHNOLOGY] id=$basket version=1 | Holds the order"), outline)
        assertFalse(outline.contains("container ("), "containers are listed under their system, not as a group of their own")

        given().get("$model/containers/${web.field("id")}").then().statusCode(200).body("technology", equalTo("React"))
    }

    @Test
    fun `an element can be moved and its technology cleared over MCP`() {
        val one = create("software_system", "One")
        val two = create("software_system", "Two")
        val api = create("container", "API", "parent" to one, "technology" to "Go")
        val moved = call("element_update", "workspace" to ws, "id" to api, "version" to 1, "parent" to two, "technology" to "")
        assertFalse(moved.error, moved.text)
        assertEquals(two, moved.field("parent"))
        assertFalse(moved.json.containsKey("technology"))
        assertEquals("API", moved.field("name"))
    }

    @Test
    fun `a container's type is set, shown in the outline and cleared over MCP`() {
        val sys = create("software_system", "Online Store")
        val agent = call("element_create", "workspace" to ws, "kind" to "container", "name" to "Planner",
            "containerType" to "ai_agent", "technology" to "Python", "parent" to sys)
        assertFalse(agent.error, agent.text)
        assertEquals("ai_agent", agent.field("containerType"))
        assertTrue(call("model_outline", "workspace" to ws).text.contains("container Planner (ai_agent) [Python]"))

        val bad = call("element_create", "workspace" to ws, "kind" to "container", "name" to "Odd",
            "containerType" to "docker", "parent" to sys)
        assertTrue(bad.error, bad.text)
        assertTrue(bad.text.contains("ai_function"), "the error lists the types: ${bad.text}")

        val cleared = call("element_update", "workspace" to ws, "id" to agent.field("id"), "version" to 1, "containerType" to "")
        assertFalse(cleared.error, cleared.text)
        assertFalse(cleared.json.containsKey("containerType"))
    }

    @Test
    fun `a relationship created over MCP is visible over REST, and the reverse`() {
        val customer = create("person", "Customer", "external" to true)
        val sys = create("software_system", "Online Store")
        val web = create("container", "Web App", "parent" to sys)

        val created = relate(customer, web, "description" to "Buys books", "technology" to "HTTPS")
        assertFalse(created.error, created.text)
        assertFalse(created.text.contains("\n"), "one line")
        val rid = created.field("id")
        given().get("$model/relationships/$rid").then().statusCode(200)
            .body("source", equalTo(customer)).body("target", equalTo(web)).body("description", equalTo("Buys books"))

        val viaRest: String = given().contentType(ContentType.JSON).body("""{"source":"$web","target":"$customer"}""")
            .post("$model/relationships").then().statusCode(201).extract().path("id")

        val outline = call("model_outline", "workspace" to ws).text
        assertTrue(outline.contains("relationship (2)"), outline)
        assertTrue(outline.contains("\n- Customer -> Online Store / Web App | Buys books [HTTPS] id=$rid version=1"), outline)
        assertTrue(outline.contains("\n- Online Store / Web App -> Customer | NO DESCRIPTION id=$viaRest version=1"), outline)

        val changed = call("relationship_update", "workspace" to ws, "id" to rid, "version" to 1, "technology" to "")
        assertFalse(changed.error, changed.text)
        assertEquals("Buys books", changed.field("description"))
        assertFalse(changed.json.containsKey("technology"))

        assertFalse(call("relationship_delete", "workspace" to ws, "id" to rid).error)
        given().get("$model/relationships/$rid").then().statusCode(404)
    }

    @Test
    fun `relationship rules carry the same codes as REST`() {
        val customer = create("person", "Customer")
        val sys = create("software_system", "Online Store")
        val web = create("container", "Web App", "parent" to sys)
        val first = relate(customer, sys, "description" to "Uses")
        assertEquals("relationship_exists", relate(customer, sys, "description" to "uses").field("code"))
        assertEquals("validation_failed", relate(web, sys).field("code"))
        assertEquals("validation_failed", relate(customer, "missing").field("code"))
        call("relationship_update", "workspace" to ws, "id" to first.field("id"), "version" to 1, "description" to "Shops")
        val stale = call("relationship_update", "workspace" to ws, "id" to first.field("id"), "version" to 1, "description" to "Late")
        assertEquals("stale_version", stale.field("code"))
        assertEquals("Shops", stale.json["current"]!!.jsonObject["description"]!!.jsonPrimitive.content)
        assertEquals("not_found", call("relationship_delete", "workspace" to ws, "id" to "missing").field("code"))
    }

    @Test
    fun `deleting reports what went with it`() {
        val customer = create("person", "Customer")
        val sys = create("software_system", "Online Store")
        val web = create("container", "Web App", "parent" to sys)
        val basket = create("component", "Basket", "parent" to web)
        relate(customer, web)
        relate(customer, basket)

        val deleted = call("element_delete", "workspace" to ws, "id" to sys)
        assertFalse(deleted.error, deleted.text)
        assertEquals(sys, deleted.field("deleted"))
        val also = deleted.json["also"]!!.jsonObject
        assertEquals(setOf("container", "component", "relationship"), also.keys)
        assertEquals(1, also["container"]!!.jsonPrimitive.int)
        assertEquals(1, also["component"]!!.jsonPrimitive.int)
        assertEquals(2, also["relationship"]!!.jsonPrimitive.int)

        val alone = call("element_delete", "workspace" to ws, "id" to customer)
        assertEquals("""{"deleted":"$customer"}""", alone.text)
    }

    @Test
    fun `elements and relationships can be listed in part`() {
        val customer = create("person", "Customer")
        val sys = create("software_system", "Online Store")
        val web = create("container", "Web App", "parent" to sys)
        create("container", "Database", "parent" to sys)
        relate(customer, web, "description" to "Shops")
        relate(customer, sys, "description" to "Complains")

        val containers = call("element_list", "workspace" to ws, "kind" to "container", "parent" to sys)
        assertFalse(containers.error, containers.text)
        assertEquals(2, containers.json["total"]!!.jsonPrimitive.int)
        assertEquals("Database", containers.json["items"]!!.jsonArray[0].jsonObject["name"]!!.jsonPrimitive.content)
        assertEquals(1, call("element_list", "workspace" to ws, "q" to "web").json["total"]!!.jsonPrimitive.int)
        assertEquals(1, call("element_list", "workspace" to ws, "size" to 1, "page" to 2).json["items"]!!.jsonArray.size)
        assertEquals("validation_failed", call("element_list", "workspace" to ws, "kind" to "gadget").field("code"))

        val ofWeb = call("relationship_list", "workspace" to ws, "element" to web)
        assertEquals(1, ofWeb.json["total"]!!.jsonPrimitive.int)
        assertEquals(2, call("relationship_list", "workspace" to ws).json["total"]!!.jsonPrimitive.int)
    }

    @Test
    fun `a group created over MCP shows in the outline with its members below it`() {
        val sys = create("software_system", "Online Store")
        val bank = call("group_create", "workspace" to ws, "name" to "Big Bank")
        assertFalse(bank.error, bank.text)
        assertFalse(bank.text.contains("\n"), "one line")
        val storefront = call("group_create", "workspace" to ws, "name" to "Storefront", "parent" to sys).field("id")
        val teller = create("person", "Teller", "group" to bank.field("id"))
        val web = create("container", "Web App", "parent" to sys, "group" to storefront)
        val api = create("container", "API", "parent" to sys)

        val outline = call("model_outline", "workspace" to ws).text
        assertTrue(outline.contains("\n- group Big Bank id=${bank.field("id")} version=1\n  - Teller [internal] id=$teller"), outline)
        // A top-level person or software system takes its kind from the heading, grouped or not.
        assertFalse(outline.contains("- person "), outline)
        assertTrue(outline.contains("\n  - group Storefront id=$storefront version=1\n    - container Web App [NO TECHNOLOGY] id=$web"), outline)
        assertTrue(outline.contains("\n  - container API [NO TECHNOLOGY] id=$api"), outline)

        given().get("$model/groups/$storefront").then().statusCode(200).body("parent", equalTo(sys))
        assertEquals(1, call("element_list", "workspace" to ws, "group" to storefront).json["total"]!!.jsonPrimitive.int)

        val renamed = call("group_update", "workspace" to ws, "id" to storefront, "version" to 1, "name" to "Shop front")
        assertEquals("Shop front", renamed.field("name"))
        // The colour alone: the name stays. An unknown colour is refused; empty clears it.
        val teal = call("group_update", "workspace" to ws, "id" to storefront, "version" to 2, "colour" to "teal")
        assertEquals("teal", teal.field("colour"))
        assertEquals("Shop front", teal.field("name"))
        assertTrue(call("model_outline", "workspace" to ws).text.contains("group Shop front id=$storefront version=3 colour=teal"))
        assertEquals("validation_failed", call("group_update", "workspace" to ws, "id" to storefront, "version" to 3, "colour" to "pink").field("code"))
        assertFalse(call("group_update", "workspace" to ws, "id" to storefront, "version" to 3, "colour" to "").json.containsKey("colour"))
        assertEquals("name_taken", call("group_create", "workspace" to ws, "name" to "shop FRONT", "parent" to sys).field("code"))
        assertEquals("validation_failed", create2("container", "Odd", "parent" to sys, "group" to bank.field("id")).field("code"))

        assertFalse(call("group_delete", "workspace" to ws, "id" to storefront).error)
        assertFalse(call("element_get", "workspace" to ws, "id" to web).json.containsKey("group"))
    }

    @Test
    fun `a group of people only is listed once, under person, and an empty group once, under software_system`() {
        val customers = call("group_create", "workspace" to ws, "name" to "Customers").field("id")
        val empty = call("group_create", "workspace" to ws, "name" to "Nobody yet").field("id")
        create("person", "Shopper", "group" to customers)
        create("software_system", "Online Store")

        val outline = call("model_outline", "workspace" to ws).text
        val people = outline.substringAfter("person (1)").substringBefore("software_system (1)")
        val systems = outline.substringAfter("software_system (1)").substringBefore("relationship (")
        assertTrue(people.contains("group Customers id=$customers"), outline)
        assertFalse(systems.contains("Customers"), outline)
        assertTrue(systems.contains("group Nobody yet id=$empty"), outline)
        assertFalse(people.contains("Nobody yet"), outline)
    }

    @Test
    fun `moving over MCP without a group clears it, and an empty group leaves it`() {
        val one = create("software_system", "One")
        val two = create("software_system", "Two")
        val g = call("group_create", "workspace" to ws, "name" to "G", "parent" to one).field("id")
        val api = create("container", "API", "parent" to one, "group" to g)
        val left = call("element_update", "workspace" to ws, "id" to api, "version" to 1, "group" to "")
        assertFalse(left.json.containsKey("group"), left.text)
        val back = call("element_update", "workspace" to ws, "id" to api, "version" to 2, "group" to g)
        assertEquals(g, back.field("group"))
        val moved = call("element_update", "workspace" to ws, "id" to api, "version" to 3, "parent" to two)
        assertFalse(moved.error, moved.text)
        assertFalse(moved.json.containsKey("group"))
    }

    @Test
    fun `deleting a system reports its groups`() {
        val sys = create("software_system", "Online Store")
        call("group_create", "workspace" to ws, "name" to "Storefront", "parent" to sys)
        val web = create("container", "Web App", "parent" to sys)
        call("group_create", "workspace" to ws, "name" to "Layers", "parent" to web)
        val also = call("element_delete", "workspace" to ws, "id" to sys).json["also"]!!.jsonObject
        assertEquals(2, also["group"]!!.jsonPrimitive.int)
        assertEquals(1, also["container"]!!.jsonPrimitive.int)
    }

    @Test
    fun `deployment can be modelled over MCP and read in the outline`() {
        val sys = create("software_system", "Online Store")
        val web = create("container", "Web App", "parent" to sys)
        val live = call("environment_create", "workspace" to ws, "name" to "Live", "description" to "Production in AWS")
        assertFalse(live.error, live.text)
        assertFalse(live.text.contains("\n"), "one line")
        val env = live.field("id")
        val aws = call("element_create", "workspace" to ws, "kind" to "deployment_node", "name" to "AWS", "environment" to env)
        assertFalse(aws.error, aws.text)
        assertEquals("1", aws.field("instances"))
        val eks = call("element_create", "workspace" to ws, "kind" to "deployment_node", "name" to "EKS",
            "technology" to "Kubernetes", "parent" to aws.field("id"), "instances" to "3")
        assertFalse(eks.error, eks.text)
        assertEquals(env, eks.field("environment"))
        val instance = call("element_create", "workspace" to ws, "kind" to "container_instance",
            "parent" to eks.field("id"), "instanceOf" to web)
        assertFalse(instance.error, instance.text)
        assertEquals("Web App", instance.field("name"))
        val lb = create2("infrastructure_node", "Load balancer", "parent" to aws.field("id"), "technology" to "ALB")
        assertFalse(lb.error, lb.text)
        assertFalse(relate(lb.field("id"), instance.field("id"), "description" to "Forwards requests to").error)

        val outline = call("model_outline", "workspace" to ws).text
        assertTrue(outline.contains("\n\ndeployment_environment Live id=$env version=1 | Production in AWS"), outline)
        assertTrue(outline.contains("\n- deployment_node AWS id=${aws.field("id")} version=1 | NO DESCRIPTION"), outline)
        assertTrue(outline.contains("\n  - deployment_node EKS [Kubernetes] x 3 id=${eks.field("id")} version=1"), outline)
        assertTrue(outline.contains("\n    - container_instance of Online Store / Web App id=${instance.field("id")} version=1"), outline)
        assertTrue(outline.contains("\n  - infrastructure_node Load balancer [ALB] id=${lb.field("id")}"), outline)
        assertTrue(
            outline.contains("\n- Live / AWS / Load balancer -> Live / AWS / EKS / Web App | Forwards requests to id="), outline,
        )

        given().get("$model/deployment-nodes/${eks.field("id")}").then().statusCode(200).body("instances", equalTo("3"))
        val scaled = call("element_update", "workspace" to ws, "id" to eks.field("id"), "version" to 1, "instances" to "2..N")
        assertEquals("2..N", scaled.field("instances"))
        val top = call("element_update", "workspace" to ws, "id" to eks.field("id"), "version" to 2, "parent" to "")
        assertFalse(top.error, top.text)
        assertFalse(top.json.containsKey("parent"))
        assertEquals(2, call("element_list", "workspace" to ws, "environment" to env, "kind" to "deployment_node").json["total"]!!.jsonPrimitive.int)

        val renamed = call("environment_update", "workspace" to ws, "id" to env, "version" to 1, "name" to "Production")
        assertEquals("Production", renamed.field("name"))
        assertEquals("Production in AWS", renamed.field("description"))
        assertEquals("validation_failed", create2("deployment_node", "Nowhere").field("code"))
        assertEquals("validation_failed", create2("deployment_node", "Odd", "environment" to env, "instances" to "lots").field("code"))
        assertEquals("name_taken", call("environment_create", "workspace" to ws, "name" to "production").field("code"))
    }

    @Test
    fun `deleting an environment reports what went with it`() {
        val sys = create("software_system", "Online Store")
        val web = create("container", "Web App", "parent" to sys)
        val env = call("environment_create", "workspace" to ws, "name" to "Live").field("id")
        val aws = create("deployment_node", "AWS", "environment" to env)
        val eks = create("deployment_node", "EKS", "parent" to aws)
        val instance = call("element_create", "workspace" to ws, "kind" to "container_instance", "parent" to eks, "instanceOf" to web).field("id")
        val lb = create("infrastructure_node", "Load balancer", "parent" to aws)
        relate(lb, instance)

        val gone = call("element_delete", "workspace" to ws, "id" to web)
        assertEquals(1, gone.json["also"]!!.jsonObject["container_instance"]!!.jsonPrimitive.int)
        assertEquals(1, gone.json["also"]!!.jsonObject["relationship"]!!.jsonPrimitive.int)

        val deleted = call("environment_delete", "workspace" to ws, "id" to env)
        assertFalse(deleted.error, deleted.text)
        assertEquals(env, deleted.field("deleted"))
        val also = deleted.json["also"]!!.jsonObject
        assertEquals(setOf("deployment_node", "infrastructure_node"), also.keys)
        assertEquals(2, also["deployment_node"]!!.jsonPrimitive.int)
        assertEquals("not_found", call("environment_delete", "workspace" to ws, "id" to env).field("code"))
    }

    @Test
    fun `the guide explains deployment`() {
        val guide = call("modeling_guide").text
        for (expected in listOf(
            "deployment_node", "infrastructure_node", "container_instance", "software_system_instance",
            "instanceOf", "1..N", "environment_create", "infrastructure_node -> ",
        )) {
            assertTrue(guide.contains(expected), "guide should mention $expected")
        }
        val rule4 = guide.lines().first { it.startsWith("4. ") }
        assertTrue(rule4.contains("on people and software systems only"), rule4)
        assertTrue(guide.contains("every element and every relationship has a list of technologies"), guide)
    }

    @Test
    fun `the catalogue and ordered assignments can be managed over MCP`() {
        val kotlin = call("technology_create", "workspace" to ws, "name" to "Kotlin", "category" to "language", "radar" to "adopt")
        assertFalse(kotlin.error, kotlin.text)
        assertEquals("unknown", kotlin.field("lifecycle"))
        assertEquals("name_taken", call("technology_create", "workspace" to ws, "name" to "kotlin").field("code"))
        val quarkus = call("technology_create", "workspace" to ws, "name" to "Quarkus").field("id")
        val k = kotlin.field("id")

        val sys = create("software_system", "Online Store")
        val api = create2("container", "API", "parent" to sys, "technologies" to listOf(quarkus, k))
        assertFalse(api.error, api.text)
        assertEquals("Quarkus, Kotlin", api.field("technology"))
        // The whole list in a new order, with one more by name: given as text, the unknown name joins the catalogue.
        val reordered = call("element_update", "workspace" to ws, "id" to api.field("id"), "version" to 1, "technologies" to listOf(k, quarkus))
        assertEquals("Kotlin, Quarkus", reordered.field("technology"))
        val byName = call("element_update", "workspace" to ws, "id" to api.field("id"), "version" to 2, "technology" to "Kotlin, Quarkus, Micrometer")
        assertEquals(3, byName.json["technologies"]!!.jsonArray.size)
        assertEquals("validation_failed", call("element_update", "workspace" to ws, "id" to api.field("id"), "version" to 3, "technologies" to listOf(k, k)).field("code"))

        val web = create("container", "Web", "parent" to sys)
        val line = relate(web, api.field("id"), "technologies" to listOf(k))
        assertFalse(line.error, line.text)
        val outline = call("model_outline", "workspace" to ws).text
        assertTrue(outline.contains("- container API [Kotlin, Quarkus, Micrometer] id="), outline)
        assertTrue(outline.contains("| NO DESCRIPTION [Kotlin] id=${line.field("id")}"), outline)

        val listed = call("technology_list", "workspace" to ws, "inUse" to true, "q" to "kot")
        assertEquals(1, listed.json["total"]!!.jsonPrimitive.int)
        assertEquals(1, call("technology_get", "workspace" to ws, "id" to k).json["relationships"]!!.jsonPrimitive.int)
        val renamed = call("technology_update", "workspace" to ws, "id" to k, "version" to 1, "name" to "Kotlin 2", "lifecycle" to "deprecated")
        assertEquals("deprecated", renamed.field("lifecycle"))
        assertEquals("Kotlin 2, Quarkus, Micrometer", call("element_get", "workspace" to ws, "id" to api.field("id")).field("technology"))
        assertEquals("technology_in_use", call("technology_delete", "workspace" to ws, "id" to k).field("code"))
        val spare = call("technology_create", "workspace" to ws, "name" to "Spare").field("id")
        assertFalse(call("technology_delete", "workspace" to ws, "id" to spare).error)
        assertTrue(call("modeling_guide").text.contains("technology_in_use"))
    }

    @Test
    fun `usage can be read and technologies merged over MCP`() {
        val target = call("technology_create", "workspace" to ws, "name" to "PostgreSQL", "radar" to "adopt").field("id")
        val source = call("technology_create", "workspace" to ws, "name" to "Postgres", "radar" to "trial").field("id")
        val sys = create("software_system", "Online Store")
        val db = create2("container", "Orders", "parent" to sys, "technologies" to listOf(source)).field("id")

        val usage = call("technology_usage", "workspace" to ws, "technology" to source)
        assertFalse(usage.error, usage.text)
        // Only the container: its system does not have the technology.
        assertEquals(listOf(db), Json.parseToJsonElement(usage.text).jsonArray.map { it.jsonObject["id"]!!.jsonPrimitive.content })
        assertEquals("not_found", call("technology_usage", "workspace" to ws, "technology" to "nope").field("code"))

        val preview = call("technology_merge", "workspace" to ws, "target" to target, "sources" to listOf(source), "dryRun" to true)
        assertEquals("false", preview.field("merged"))
        assertEquals(1, preview.json["affectedOwners"]!!.jsonPrimitive.int)
        assertTrue(preview.text.contains("\"field\":\"radar\""), preview.text)
        assertEquals("Postgres", call("element_get", "workspace" to ws, "id" to db).field("technology"))

        val merged = call("technology_merge", "workspace" to ws, "target" to target, "sources" to listOf(source), "radar" to "trial", "aliases" to true)
        assertFalse(merged.error, merged.text)
        assertEquals("PostgreSQL", call("element_get", "workspace" to ws, "id" to db).field("technology"))
        assertEquals("trial", call("technology_get", "workspace" to ws, "id" to target).field("radar"))
        assertEquals("not_found", call("technology_get", "workspace" to ws, "id" to source).field("code"))
        assertEquals("validation_failed", call("technology_merge", "workspace" to ws, "target" to target, "sources" to listOf(target)).field("code"))
        assertTrue(call("modeling_guide").text.contains("technology_merge"))
    }

    @Test
    fun `an agent finds a starter, adds it once, and gives a technology a logo of the library`() {
        val offered = call("technology_starter_list", "workspace" to ws, "q" to "angu")
        assertFalse(offered.error, offered.text)
        assertEquals(listOf("angular", "angularmaterial", "angularjs"), Json.parseToJsonElement(offered.text).jsonArray.map { it.jsonObject["key"]!!.jsonPrimitive.content })

        val added = call("technology_starter_add", "workspace" to ws, "starter" to "angular")
        assertFalse(added.error, added.text)
        assertEquals("devicon:angular", added.field("icon"))
        assertEquals("unknown", added.field("lifecycle"))
        assertEquals(added.field("id"), call("technology_starter_add", "workspace" to ws, "starter" to "angular").field("id"))
        assertEquals("not_found", call("technology_starter_add", "workspace" to ws, "starter" to "nope").field("code"))
        assertFalse(call("technology_starter_list", "workspace" to ws, "q" to "angular").text.contains("\"key\":\"angular\""))
        val shop = create("software_system", "Shop", "technologies" to listOf(added.field("id")))
        assertEquals("Angular", call("element_get", "workspace" to ws, "id" to shop).field("technology"))

        val logos = call("technology_icon_list", "q" to "kotlin", "size" to 3)
        assertEquals("devicon:kotlin", logos.json["items"]!!.jsonArray.first().jsonObject["icon"]!!.jsonPrimitive.content)
        val kotlin = call("technology_create", "workspace" to ws, "name" to "Kotlin", "icon" to "devicon:kotlin")
        assertEquals("devicon:kotlin", kotlin.field("icon"))
        assertEquals("validation_failed", call("technology_update", "workspace" to ws, "id" to kotlin.field("id"), "version" to 1, "icon" to "https://evil.example/x.svg").field("code"))
        assertEquals("validation_failed", call("technology_update", "workspace" to ws, "id" to kotlin.field("id"), "version" to 1, "icon" to "upload:${UUID.randomUUID()}").field("code"))
        val guide = call("modeling_guide").text
        assertTrue(guide.contains("technology_starter_add") && guide.contains("devicon:postgresql"))
    }

    @Test
    fun `the guide explains containers, components and relationships`() {
        val guide = call("modeling_guide").text
        for (expected in listOf(
            "container", "component", "Not Docker", "technology", "relationship_exists", "unidirectional",
            "relationship_create", "element_list", "parent", "group_create", "Groups", "Rules Ruedi enforces",
        )) {
            assertTrue(guide.contains(expected), "guide should mention $expected")
        }
    }
}
