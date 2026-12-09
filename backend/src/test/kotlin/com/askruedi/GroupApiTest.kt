package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import org.hamcrest.CoreMatchers.equalTo
import org.hamcrest.CoreMatchers.hasItems
import org.hamcrest.Matchers.contains
import org.hamcrest.Matchers.hasSize
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

@QuarkusTest
class GroupApiTest {

    private lateinit var ws: String
    private val model get() = "/api/workspaces/$ws/model"
    private val people get() = "$model/people"
    private val systems get() = "$model/software-systems"
    private val containers get() = "$model/containers"
    private val components get() = "$model/components"
    private val groups get() = "$model/groups"

    private lateinit var sys: String

    @BeforeEach
    fun workspace() {
        ws = "grp-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Group test","key":"$ws"}""").then().statusCode(201)
        sys = id(systems, """{"name":"Online Store"}""")
    }

    private fun post(path: String, body: String) = given().contentType(ContentType.JSON).body(body).post(path)
    private fun put(path: String, body: String) = given().contentType(ContentType.JSON).body(body).put(path)
    private fun id(path: String, body: String): String = post(path, body).then().statusCode(201).extract().path("id")

    @Test
    fun `a group holds elements that share its parent`() {
        val bank = post(groups, """{"name":"Big Bank"}""").then().statusCode(201)
            .body("name", equalTo("Big Bank")).body("parent", equalTo(null as String?))
            .body("workspace", equalTo(ws)).body("version", equalTo(1)).extract().path<String>("id")
        post(people, """{"name":"Teller","group":"$bank"}""").then().statusCode(201).body("group", equalTo(bank))
        post(systems, """{"name":"Mainframe","group":"$bank"}""").then().statusCode(201).body("group", equalTo(bank))

        val storefront = id(groups, """{"name":"Storefront","parent":"$sys"}""")
        val web = post(containers, """{"name":"Web App","parent":"$sys","group":"$storefront"}""").then().statusCode(201)
            .body("group", equalTo(storefront)).extract().path<String>("id")
        post(containers, """{"name":"API","parent":"$sys","group":"$bank"}""").then()
            .statusCode(400).body("code", equalTo("validation_failed")).body("errors.field", hasItems("group"))
        post(containers, """{"name":"API","parent":"$sys","group":"no-such-group"}""").then()
            .statusCode(400).body("errors.field", hasItems("group"))

        val layers = id(groups, """{"name":"Layers","parent":"$web"}""")
        post(components, """{"name":"Basket","parent":"$web","group":"$layers"}""").then().statusCode(201)
        post(components, """{"name":"Checkout","parent":"$web","group":"$storefront"}""").then()
            .statusCode(400).body("errors.field", hasItems("group"))
        post(containers, """{"name":"Ungrouped","parent":"$sys"}""").then().statusCode(201).body("group", equalTo(null as String?))
    }

    @Test
    fun `a group belongs to the workspace, a software system or a container`() {
        val person = id(people, """{"name":"Customer"}""")
        val web = id(containers, """{"name":"Web App","parent":"$sys"}""")
        val basket = id(components, """{"name":"Basket","parent":"$web"}""")
        post(groups, """{"name":"In a person","parent":"$person"}""").then().statusCode(400).body("errors.field", hasItems("parent"))
        post(groups, """{"name":"In a component","parent":"$basket"}""").then().statusCode(400).body("errors.field", hasItems("parent"))
        post(groups, """{"name":"Nowhere","parent":"missing"}""").then().statusCode(400).body("errors.field", hasItems("parent"))
        post(groups, """{"name":"  "}""").then().statusCode(400).body("errors.field", hasItems("name"))
        post(groups, """{"name":"${"g".repeat(256)}"}""").then().statusCode(400).body("errors.field", hasItems("name"))
    }

    @Test
    fun `group names are unique within their parent`() {
        val other = id(systems, """{"name":"Back Office"}""")
        id(groups, """{"name":"Storefront","parent":"$sys"}""")
        post(groups, """{"name":"storefront","parent":"$sys"}""").then().statusCode(409)
            .body("code", equalTo("name_taken")).body("errors.field", hasItems("name"))
        post(groups, """{"name":"Storefront","parent":"$other"}""").then().statusCode(201)
        post(groups, """{"name":"Storefront"}""").then().statusCode(201)
    }

    @Test
    fun `a group can be renamed but its parent cannot change`() {
        val other = id(systems, """{"name":"Back Office"}""")
        val g = id(groups, """{"name":"Storefront","parent":"$sys"}""")
        val record = given().get("$groups/$g").then().statusCode(200).extract().asString()
        put("$groups/$g", record).then().statusCode(200).body("version", equalTo(2))
        put("$groups/$g", """{"name":"Shop front","parent":"$sys","version":2}""").then().statusCode(200)
            .body("name", equalTo("Shop front")).body("version", equalTo(3))
        put("$groups/$g", """{"name":"Shop front","parent":"$other","version":3}""").then().statusCode(400)
            .body("errors.field", hasItems("parent"))
        put("$groups/$g", """{"name":"Late","version":2}""").then().statusCode(409)
            .body("code", equalTo("stale_version")).body("current.name", equalTo("Shop front"))
    }

    @Test
    fun `deleting a group leaves its members ungrouped and unchanged`() {
        val g = id(groups, """{"name":"Storefront","parent":"$sys"}""")
        val web = id(containers, """{"name":"Web App","parent":"$sys","group":"$g"}""")
        given().delete("$groups/$g").then().statusCode(204)
        given().get("$groups/$g").then().statusCode(404).body("code", equalTo("not_found"))
        given().get("$containers/$web").then().statusCode(200)
            .body("group", equalTo(null as String?)).body("version", equalTo(1))
    }

    @Test
    fun `an element can join, change and leave a group`() {
        val a = id(groups, """{"name":"A","parent":"$sys"}""")
        val b = id(groups, """{"name":"B","parent":"$sys"}""")
        val web = id(containers, """{"name":"Web App","parent":"$sys"}""")
        put("$containers/$web", """{"name":"Web App","parent":"$sys","group":"$a","version":1}""").then().statusCode(200)
            .body("group", equalTo(a))
        put("$containers/$web", """{"name":"Web App","parent":"$sys","group":"$b","version":2}""").then().statusCode(200)
            .body("group", equalTo(b))
        put("$containers/$web", """{"name":"Web App","parent":"$sys","version":3}""").then().statusCode(200)
            .body("group", equalTo(null as String?))
    }

    @Test
    fun `a move leaves the group behind`() {
        val other = id(systems, """{"name":"Back Office"}""")
        val g = id(groups, """{"name":"Storefront","parent":"$sys"}""")
        val web = id(containers, """{"name":"Web App","parent":"$sys","group":"$g"}""")
        put("$containers/$web", """{"name":"Web App","parent":"$other","group":"$g","version":1}""").then().statusCode(400)
            .body("errors.field", hasItems("group"))
        put("$containers/$web", """{"name":"Web App","parent":"$other","version":1}""").then().statusCode(200)
            .body("parent", equalTo(other)).body("group", equalTo(null as String?))
    }

    @Test
    fun `a group has an optional colour from a closed list`() {
        val g = post(groups, """{"name":"Sales","colour":"teal"}""").then().statusCode(201)
            .body("colour", equalTo("teal")).extract().path<String>("id")
        post(groups, """{"name":"Plain"}""").then().statusCode(201).body("colour", equalTo(null as String?))
        post(groups, """{"name":"Pink","colour":"pink"}""").then().statusCode(400)

        put("$groups/$g", """{"name":"Sales","colour":"green","version":1}""").then().statusCode(200)
            .body("colour", equalTo("green")).body("version", equalTo(2))
        // PUT sends the whole group: without a colour it has none.
        put("$groups/$g", """{"name":"Sales","version":2}""").then().statusCode(200)
            .body("colour", equalTo(null as String?))
    }

    @Test
    fun `deleting a system deletes its groups`() {
        val g = id(groups, """{"name":"Storefront","parent":"$sys"}""")
        val web = id(containers, """{"name":"Web App","parent":"$sys"}""")
        val inner = id(groups, """{"name":"Layers","parent":"$web"}""")
        given().delete("$systems/$sys").then().statusCode(204)
        given().get("$groups/$g").then().statusCode(404)
        given().get("$groups/$inner").then().statusCode(404)
    }

    @Test
    fun `groups come with the whole model and filter elements`() {
        val bank = id(groups, """{"name":"Big Bank"}""")
        val storefront = id(groups, """{"name":"Storefront","parent":"$sys"}""")
        id(people, """{"name":"Teller","group":"$bank"}""")
        id(containers, """{"name":"Web App","parent":"$sys","group":"$storefront"}""")

        given().get(model).then().statusCode(200).body("groups", hasSize<Any>(2))
            .body("groups.name", contains("Big Bank", "Storefront"))
        given().queryParam("group", storefront).get("$model/elements").then().body("total", equalTo(1))
            .body("items.name", contains("Web App"))
        given().queryParam("group", bank).get(people).then().body("total", equalTo(1))

        given().get(groups).then().body("total", equalTo(2))
        given().queryParam("parent", sys).get(groups).then().body("items.name", contains("Storefront"))
        given().queryParam("parent", "none").get(groups).then().body("items.name", contains("Big Bank"))
        given().queryParam("q", "BANK").get(groups).then().body("total", equalTo(1))
        given().queryParam("ids", "$bank,$storefront").get(groups).then().body("total", equalTo(2))
    }
}
