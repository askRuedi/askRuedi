package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import org.hamcrest.CoreMatchers.equalTo
import org.hamcrest.CoreMatchers.hasItems
import org.hamcrest.Matchers.contains
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

@QuarkusTest
class HierarchyApiTest {

    private lateinit var ws: String
    private val model get() = "/api/workspaces/$ws/model"
    private val people get() = "$model/people"
    private val systems get() = "$model/software-systems"
    private val containers get() = "$model/containers"
    private val components get() = "$model/components"
    private val elements get() = "$model/elements"

    @BeforeEach
    fun workspace() {
        ws = "tree-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Hierarchy test","key":"$ws"}""").then().statusCode(201)
    }

    private fun post(path: String, body: String) = given().contentType(ContentType.JSON).body(body).post(path)
    private fun put(path: String, body: String) = given().contentType(ContentType.JSON).body(body).put(path)
    private fun id(path: String, body: String): String = post(path, body).then().statusCode(201).extract().path("id")

    @Test
    fun `a container lives in a software system and a component in a container`() {
        val sys = id(systems, """{"name":"Online Store"}""")
        val web = post(containers, """{"name":"Web App","technology":"React","parent":"$sys"}""").then().statusCode(201)
            .body("kind", equalTo("container")).body("parent", equalTo(sys)).body("technology", equalTo("React"))
            .body("external", equalTo(null as Boolean?)).extract().path<String>("id")
        post(components, """{"name":"Basket","technology":"TypeScript","parent":"$web"}""").then().statusCode(201)
            .body("kind", equalTo("component")).body("parent", equalTo(web))
        given().get("$systems/$sys").then().statusCode(200)
            .body("parent", equalTo(null as String?)).body("technology", equalTo(null as String?))
    }

    @Test
    fun `a parent of the wrong kind is refused`() {
        val sys = id(systems, """{"name":"Online Store"}""")
        val person = id(people, """{"name":"Customer"}""")
        post(containers, """{"name":"Orphan"}""").then().statusCode(400)
            .body("code", equalTo("validation_failed")).body("errors.field", hasItems("parent"))
        post(containers, """{"name":"In a person","parent":"$person"}""").then().statusCode(400).body("errors.field", hasItems("parent"))
        post(components, """{"name":"In a system","parent":"$sys"}""").then().statusCode(400).body("errors.field", hasItems("parent"))
        post(people, """{"name":"Nested person","parent":"$sys"}""").then().statusCode(400).body("errors.field", hasItems("parent"))
        post(containers, """{"name":"Nowhere","parent":"no-such-id"}""").then().statusCode(400).body("errors.field", hasItems("parent"))

        val other = "tree-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Other","key":"$other"}""").then().statusCode(201)
        val foreign = id("/api/workspaces/$other/model/software-systems", """{"name":"Elsewhere"}""")
        post(containers, """{"name":"Smuggled","parent":"$foreign"}""").then().statusCode(400).body("errors.field", hasItems("parent"))
    }

    @Test
    fun `fields that do not apply to the kind are refused`() {
        val sys = id(systems, """{"name":"Online Store"}""")
        // Every kind can have technologies; only what a kind has no place for is refused.
        post(people, """{"name":"Coder","technology":"Java"}""").then().statusCode(201).body("technology", equalTo("Java"))
        post(containers, """{"name":"Web App","parent":"$sys","external":true}""").then().statusCode(400)
            .body("errors.field", hasItems("external"))
    }

    @Test
    fun `names are unique among siblings of a kind`() {
        val one = id(systems, """{"name":"One"}""")
        val two = id(systems, """{"name":"Two"}""")
        id(containers, """{"name":"API","parent":"$one"}""")
        id(containers, """{"name":"API","parent":"$two"}""")
        post(containers, """{"name":"api","parent":"$one"}""").then().statusCode(409)
            .body("code", equalTo("name_taken")).body("errors.field", hasItems("name"))
    }

    @Test
    fun `a container can move to another system unless its name is taken there`() {
        val one = id(systems, """{"name":"One"}""")
        val two = id(systems, """{"name":"Two"}""")
        val three = id(systems, """{"name":"Three"}""")
        val api = id(containers, """{"name":"API","parent":"$one"}""")
        id(containers, """{"name":"API","parent":"$three"}""")
        val person = id(people, """{"name":"Customer"}""")

        put("$containers/$api", """{"name":"API","parent":"$two","version":1}""").then().statusCode(200)
            .body("parent", equalTo(two)).body("version", equalTo(2))
        put("$containers/$api", """{"name":"API","parent":"$three","version":2}""").then().statusCode(409)
            .body("code", equalTo("name_taken"))
        put("$containers/$api", """{"name":"API","parent":"$person","version":2}""").then().statusCode(400)
            .body("errors.field", hasItems("parent"))
        put("$containers/$api", """{"name":"API","version":2}""").then().statusCode(400)
            .body("errors.field", hasItems("parent"))
    }

    @Test
    fun `put accepts the container that get returned`() {
        val sys = id(systems, """{"name":"Online Store"}""")
        val web = id(containers, """{"name":"Web App","technology":"React","parent":"$sys"}""")
        val record = given().get("$containers/$web").then().statusCode(200).extract().asString()
        put("$containers/$web", record).then().statusCode(200).body("version", equalTo(2)).body("technology", equalTo("React"))
        put("$containers/$web", """{"name":"Web App","parent":"$sys","version":2}""").then().statusCode(200)
            .body("technology", equalTo(null as String?))
    }

    @Test
    fun `deleting a system deletes its containers and components`() {
        val sys = id(systems, """{"name":"Online Store"}""")
        val web = id(containers, """{"name":"Web App","parent":"$sys"}""")
        val basket = id(components, """{"name":"Basket","parent":"$web"}""")
        given().delete("$systems/$sys").then().statusCode(204)
        given().get("$containers/$web").then().statusCode(404)
        given().get("$components/$basket").then().statusCode(404)
    }

    @Test
    fun `elements of every kind are listed together`() {
        val sys = id(systems, """{"name":"Online Store"}""")
        val other = id(systems, """{"name":"Back Office"}""")
        val web = id(containers, """{"name":"Web App","parent":"$sys"}""")
        id(components, """{"name":"Basket","parent":"$web"}""")

        given().get(elements).then().statusCode(200).body("total", equalTo(4))
        given().queryParam("kind", "container").get(elements).then().body("total", equalTo(1)).body("items.name", contains("Web App"))
        given().queryParam("parent", sys).get(elements).then().body("items.name", contains("Web App"))
        given().queryParam("q", "bask").get(elements).then().body("items.kind", contains("component"))
        given().queryParam("parent", other).get(containers).then().body("total", equalTo(0))
        given().queryParam("parent", sys).get(containers).then().body("total", equalTo(1))
        given().queryParam("kind", "nonsense").get(elements).then().statusCode(400).body("errors.field", hasItems("kind"))
        given().get("$elements/$web").then().statusCode(200).body("kind", equalTo("container"))
        given().get("$elements/missing").then().statusCode(404).body("code", equalTo("not_found"))
    }

    @Test
    fun `technology is at most 255 characters`() {
        val sys = id(systems, """{"name":"Online Store"}""")
        post(containers, """{"name":"Long","parent":"$sys","technology":"${"t".repeat(256)}"}""").then().statusCode(400)
            .body("errors.field", hasItems("technology"))
        post(containers, """{"name":"Fits","parent":"$sys","technology":"${"t".repeat(255)}"}""").then().statusCode(201)
    }

    @Test
    fun `a container has an optional type, among them the AI ones`() {
        val sys = id(systems, """{"name":"Online Store"}""")
        val plain = id(containers, """{"name":"Plain","parent":"$sys"}""")
        given().get("$containers/$plain").then().body("containerType", equalTo(null as String?))
        for (type in listOf("ai_agent", "ai_function", "database", "web_app")) {
            post(containers, """{"name":"As $type","parent":"$sys","containerType":"$type"}""").then().statusCode(201)
                .body("containerType", equalTo(type))
        }
        // A PUT replaces every field, so the type stays only if it is sent back, and is cleared when left out.
        val agent = id(containers, """{"name":"Planner","parent":"$sys","containerType":"ai_agent"}""")
        put("$containers/$agent", """{"name":"Planner","parent":"$sys","containerType":"ai_function","version":1}""").then()
            .statusCode(200).body("containerType", equalTo("ai_function"))
        put("$containers/$agent", """{"name":"Planner","parent":"$sys","version":2}""").then()
            .statusCode(200).body("containerType", equalTo(null as String?))
    }

    @Test
    fun `a container type must be a known one and only a container has it`() {
        val sys = id(systems, """{"name":"Online Store"}""")
        val web = id(containers, """{"name":"Web App","parent":"$sys"}""")
        post(containers, """{"name":"Odd","parent":"$sys","containerType":"docker"}""").then().statusCode(400)
        post(systems, """{"name":"Typed","containerType":"database"}""").then().statusCode(400)
            .body("errors.field", hasItems("containerType"))
        post(components, """{"name":"Typed","parent":"$web","containerType":"database"}""").then().statusCode(400)
            .body("errors.field", hasItems("containerType"))
    }

    @Test
    fun `a person must keep its external flag`() {
        val person = id(people, """{"name":"Customer"}""")
        put("$people/$person", """{"name":"Customer","version":1}""").then().statusCode(400)
            .body("errors.field", hasItems("external"))
    }
}
