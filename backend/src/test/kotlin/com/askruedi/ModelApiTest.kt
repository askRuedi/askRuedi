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
class ModelApiTest {

    private lateinit var ws: String
    private val people get() = "/api/workspaces/$ws/model/people"
    private val systems get() = "/api/workspaces/$ws/model/software-systems"

    @BeforeEach
    fun workspace() {
        ws = "model-${UUID.randomUUID().toString().take(8)}"
        given().contentType(ContentType.JSON).body("""{"name":"Model test","key":"$ws"}""").post("/api/workspaces").then().statusCode(201)
    }

    private fun post(path: String, body: String) = given().contentType(ContentType.JSON).body(body).post(path)
    private fun put(path: String, body: String) = given().contentType(ContentType.JSON).body(body).put(path)
    private fun id(path: String, body: String): String = post(path, body).then().statusCode(201).extract().path("id")

    @Test
    fun `create returns a person that is internal unless told otherwise`() {
        post(people, """{"name":"Support Agent","description":"Answers customer questions"}""").then()
            .statusCode(201)
            .body("kind", equalTo("person")).body("location", equalTo("internal"))
            .body("workspace", equalTo(ws)).body("version", equalTo(1))
            .body("description", equalTo("Answers customer questions"))
        post(people, """{"name":"Customer","location":"external"}""").then()
            .statusCode(201).body("location", equalTo("external")).body("description", equalTo(null as String?))
    }

    @Test
    fun `software systems are a separate resource of the same shape`() {
        val sid = id(systems, """{"name":"Online Store","location":"internal"}""")
        given().get("$systems/$sid").then().statusCode(200).body("kind", equalTo("software_system"))
        given().get("$people/$sid").then().statusCode(404).body("code", equalTo("not_found"))
    }

    @Test
    fun `location must be internal or external, in exactly that spelling`() {
        post(people, """{"name":"X","location":"EXTERNAL"}""").then().statusCode(400).body("code", equalTo("validation_failed"))
        post(people, """{"name":"X","location":"partner"}""").then().statusCode(400).body("code", equalTo("validation_failed"))
        given().queryParam("location", "partner").get(people).then().statusCode(400).body("errors.field", hasItems("location"))
    }

    @Test
    fun `names are unique within a kind without regard to case, but not across kinds or accents`() {
        id(systems, """{"name":"CRM"}""")
        post(systems, """{"name":"crm"}""").then().statusCode(409)
            .contentType("application/problem+json").body("code", equalTo("name_taken")).body("errors.field", hasItems("name"))
        post(systems, """{"name":"  Crm "}""").then().statusCode(409)
        post(people, """{"name":"CRM"}""").then().statusCode(201)
        id(people, """{"name":"a"}""")
        post(people, """{"name":"ä"}""").then().statusCode(201)
        post(people, """{"name":"A"}""").then().statusCode(409)
    }

    @Test
    fun `the same name can exist in two workspaces`() {
        id(people, """{"name":"Customer"}""")
        val other = "model-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Other","key":"$other"}""").then().statusCode(201)
        post("/api/workspaces/$other/model/people", """{"name":"Customer"}""").then().statusCode(201)
    }

    @Test
    fun `name is required and limited, description is limited`() {
        post(people, """{"name":"  "}""").then().statusCode(400).body("errors.field", hasItems("name"))
        post(people, """{"description":"nameless"}""").then().statusCode(400).body("errors.field", hasItems("name"))
        post(people, """{"name":"${"n".repeat(256)}"}""").then().statusCode(400).body("errors.field", hasItems("name"))
        post(people, """{"name":"Ok","description":"${"d".repeat(2001)}"}""").then().statusCode(400).body("errors.field", hasItems("description"))
        post(people, """{"name":"${"n".repeat(255)}","description":"${"d".repeat(2000)}"}""").then().statusCode(201)
    }

    @Test
    fun `unknown fields are refused`() {
        post(people, """{"name":"X","technology":"Java"}""").then().statusCode(400).body("code", equalTo("validation_failed"))
        post(people, """{"name":"X","kind":"software_system"}""").then().statusCode(400)
    }

    @Test
    fun `put accepts the record that get returned`() {
        val pid = id(people, """{"name":"Round Trip","description":"d","location":"external"}""")
        val record = given().get("$people/$pid").then().statusCode(200).extract().asString()
        put("$people/$pid", record).then().statusCode(200)
            .body("version", equalTo(2)).body("name", equalTo("Round Trip")).body("location", equalTo("external"))
    }

    @Test
    fun `put replaces name, description and location`() {
        val pid = id(people, """{"name":"Before","description":"old"}""")
        put("$people/$pid", """{"name":"After","location":"external","version":1}""").then().statusCode(200)
            .body("name", equalTo("After")).body("location", equalTo("external"))
            .body("description", equalTo(null as String?)).body("version", equalTo(2))
    }

    @Test
    fun `put refuses a stale or missing version, a changed kind and a changed id`() {
        val pid = id(people, """{"name":"Guarded"}""")
        put("$people/$pid", """{"name":"One","location":"internal","version":1}""").then().statusCode(200)
        put("$people/$pid", """{"name":"Two","location":"internal","version":1}""").then().statusCode(409)
            .body("code", equalTo("stale_version")).body("current.name", equalTo("One")).body("current.version", equalTo(2))
        put("$people/$pid", """{"name":"Two","location":"internal"}""").then().statusCode(400).body("errors.field", hasItems("version"))
        put("$people/$pid", """{"name":"Two","location":"internal","version":2,"kind":"software_system"}""").then()
            .statusCode(400).body("errors.field", hasItems("kind"))
        put("$people/$pid", """{"name":"Two","location":"internal","version":2,"id":"another"}""").then()
            .statusCode(400).body("errors.field", hasItems("id"))
    }

    @Test
    fun `renaming onto another element's name is refused, keeping one's own is not`() {
        id(systems, """{"name":"Billing"}""")
        val sid = id(systems, """{"name":"Payments"}""")
        put("$systems/$sid", """{"name":"billing","location":"internal","version":1}""").then().statusCode(409).body("code", equalTo("name_taken"))
        put("$systems/$sid", """{"name":"PAYMENTS","location":"internal","version":1}""").then().statusCode(200).body("name", equalTo("PAYMENTS"))
    }

    @Test
    fun `delete removes one element, and deleting the workspace removes them all`() {
        val pid = id(people, """{"name":"Leaver"}""")
        id(systems, """{"name":"Stays until the workspace goes"}""")
        given().delete("$people/$pid").then().statusCode(204)
        given().get("$people/$pid").then().statusCode(404)
        given().delete("$people/$pid").then().statusCode(404)
        given().delete("/api/workspaces/$ws").then().statusCode(204)
        given().get(systems).then().statusCode(404).body("code", equalTo("not_found"))
    }

    @Test
    fun `list filters by location, searches, sorts and pages`() {
        id(people, """{"name":"Customer","location":"external"}""")
        id(people, """{"name":"auditor","location":"external"}""")
        id(people, """{"name":"Back Office","location":"internal"}""")
        id(systems, """{"name":"Not a person"}""")

        given().get(people).then().statusCode(200).body("total", equalTo(3))
            .body("items.name", contains("auditor", "Back Office", "Customer"))
        given().queryParam("location", "external").get(people).then().body("items.name", contains("auditor", "Customer"))
        given().queryParam("q", "OFFICE").get(people).then().body("items.name", contains("Back Office"))
        given().queryParam("sort", "name,desc").queryParam("size", 2).get(people).then()
            .body("total", equalTo(3)).body("items.name", contains("Customer", "Back Office"))
        given().queryParam("sort", "name,desc").queryParam("size", 2).queryParam("page", 2).get(people).then()
            .body("items.name", contains("auditor"))
        given().queryParam("sort", "location,asc").get(people).then().body("items.name", contains("auditor", "Customer", "Back Office"))
    }

    @Test
    fun `list can fetch several records by id`() {
        val a = id(people, """{"name":"A one"}""")
        id(people, """{"name":"B two"}""")
        val c = id(people, """{"name":"C three"}""")
        given().queryParam("ids", "$a,$c").get(people).then().body("total", equalTo(2)).body("items.name", contains("A one", "C three"))
    }

    @Test
    fun `an unknown workspace is not found`() {
        given().get("/api/workspaces/nope/model/people").then().statusCode(404).body("code", equalTo("not_found"))
        post("/api/workspaces/nope/model/people", """{"name":"X"}""").then().statusCode(404)
    }
}
