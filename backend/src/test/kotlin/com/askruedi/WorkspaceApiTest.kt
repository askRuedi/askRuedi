package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import org.hamcrest.CoreMatchers.equalTo
import org.hamcrest.CoreMatchers.hasItems
import org.hamcrest.CoreMatchers.notNullValue
import org.hamcrest.Matchers.contains
import org.junit.jupiter.api.Test
import java.util.UUID

@QuarkusTest
class WorkspaceApiTest {

    private fun unique(prefix: String) = "$prefix-${UUID.randomUUID().toString().take(8)}"

    private fun create(name: String, key: String? = null): String {
        val body = if (key == null) """{"name":"$name"}""" else """{"name":"$name","key":"$key"}"""
        return given().contentType(ContentType.JSON).body(body).post("/api/workspaces")
            .then().statusCode(201).extract().path("key")
    }

    @Test
    fun `create derives the key from the name and returns the record`() {
        val name = unique("Acme Corp")
        given().contentType(ContentType.JSON).body("""{"name":"$name","description":"Our company"}""")
            .post("/api/workspaces").then()
            .statusCode(201)
            .body("key", equalTo(name.lowercase().replace(" ", "-")))
            .body("name", equalTo(name))
            .body("description", equalTo("Our company"))
            .body("version", equalTo(1))
            .body("id", notNullValue())
            .body("createdAt", notNullValue())
    }

    @Test
    fun `a workspace is green unless another colour is chosen`() {
        val key = create(unique("Colour"))
        given().get("/api/workspaces/$key").then().body("colour", equalTo("green"))
        given().contentType(ContentType.JSON).body("""{"name":"Violet one","colour":"violet","version":1}""")
            .put("/api/workspaces/$key").then().statusCode(200).body("colour", equalTo("violet"))
        // A PUT without a colour keeps the one the workspace has.
        given().contentType(ContentType.JSON).body("""{"name":"Violet one","version":2}""")
            .put("/api/workspaces/$key").then().statusCode(200).body("colour", equalTo("violet"))
        given().contentType(ContentType.JSON).body("""{"name":"${unique("Teal")}","colour":"teal"}""")
            .post("/api/workspaces").then().statusCode(201).body("colour", equalTo("teal"))
    }

    @Test
    fun `a taken key is refused and a free one is suggested`() {
        val key = create(unique("Dup"))
        given().contentType(ContentType.JSON).body("""{"name":"Other","key":"$key"}""")
            .post("/api/workspaces").then()
            .statusCode(409)
            .contentType("application/problem+json")
            .body("code", equalTo("key_taken"))
            .body("errors.field", hasItems("key"))
            .body("suggestion", equalTo("$key-2"))
    }

    @Test
    fun `a name that yields no key asks for one`() {
        given().contentType(ContentType.JSON).body("""{"name":"日本"}""")
            .post("/api/workspaces").then()
            .statusCode(400)
            .body("code", equalTo("validation_failed"))
            .body("errors.field", hasItems("key"))
    }

    @Test
    fun `unknown fields, missing fields and malformed bodies are refused`() {
        given().contentType(ContentType.JSON).body("""{"name":"X","nmae":"typo"}""")
            .post("/api/workspaces").then().statusCode(400).body("code", equalTo("validation_failed"))
        given().contentType(ContentType.JSON).body("""{"description":"no name"}""")
            .post("/api/workspaces").then().statusCode(400)
            .body("code", equalTo("validation_failed")).body("errors.field", hasItems("name"))
        given().contentType(ContentType.JSON).body("""{"name":""")
            .post("/api/workspaces").then().statusCode(400).body("code", equalTo("validation_failed"))
        given().contentType(ContentType.JSON).body("""{"name":"   "}""")
            .post("/api/workspaces").then().statusCode(400).body("errors.field", hasItems("name"))
    }

    @Test
    fun `get returns one workspace and an unknown key is not found`() {
        val key = create(unique("Get"))
        given().get("/api/workspaces/$key").then().statusCode(200).body("key", equalTo(key))
        given().get("/api/workspaces/no-such-workspace").then()
            .statusCode(404).contentType("application/problem+json").body("code", equalTo("not_found"))
    }

    @Test
    fun `put accepts the record that get returned and increases the version`() {
        val key = create(unique("Round"))
        val record = given().get("/api/workspaces/$key").then().extract().asString()
        given().contentType(ContentType.JSON).body(record).put("/api/workspaces/$key").then()
            .statusCode(200).body("version", equalTo(2))
    }

    @Test
    fun `put changes name and description, and a null description clears it`() {
        val key = create(unique("Edit"))
        given().contentType(ContentType.JSON).body("""{"name":"Renamed","description":"Now described","version":1}""")
            .put("/api/workspaces/$key").then().statusCode(200)
            .body("name", equalTo("Renamed")).body("description", equalTo("Now described")).body("key", equalTo(key))
        given().contentType(ContentType.JSON).body("""{"name":"Renamed","version":2}""")
            .put("/api/workspaces/$key").then().statusCode(200)
            .body("description", equalTo(null as String?)).body("version", equalTo(3))
    }

    @Test
    fun `a stale version is a conflict that carries the current record`() {
        val key = create(unique("Stale"))
        given().contentType(ContentType.JSON).body("""{"name":"First","version":1}""").put("/api/workspaces/$key").then().statusCode(200)
        given().contentType(ContentType.JSON).body("""{"name":"Second","version":1}""").put("/api/workspaces/$key").then()
            .statusCode(409).body("code", equalTo("stale_version"))
            .body("current.name", equalTo("First")).body("current.version", equalTo(2))
    }

    @Test
    fun `put without a version, or with a different key, is refused`() {
        val key = create(unique("Strict"))
        given().contentType(ContentType.JSON).body("""{"name":"X"}""").put("/api/workspaces/$key").then()
            .statusCode(400).body("errors.field", hasItems("version"))
        given().contentType(ContentType.JSON).body("""{"name":"X","version":1,"key":"other-key"}""").put("/api/workspaces/$key").then()
            .statusCode(400).body("errors.field", hasItems("key"))
    }

    @Test
    fun `delete removes the workspace`() {
        val key = create(unique("Gone"))
        given().delete("/api/workspaces/$key").then().statusCode(204)
        given().get("/api/workspaces/$key").then().statusCode(404)
        given().delete("/api/workspaces/$key").then().statusCode(404)
    }

    @Test
    fun `list pages, searches without regard to case, and sorts by normalised name`() {
        val tag = UUID.randomUUID().toString().take(8)
        listOf("b", "A", "ä", "z", "é", "1").forEach { create("$it $tag", "k-$tag-${it.hashCode().toString(16).replace("-", "m")}") }

        given().queryParam("q", tag.uppercase()).queryParam("sort", "name,asc").get("/api/workspaces").then()
            .statusCode(200).body("total", equalTo(6)).body("page", equalTo(1)).body("size", equalTo(25))
            .body("items.name", contains("1 $tag", "A $tag", "b $tag", "z $tag", "ä $tag", "é $tag"))

        given().queryParam("q", tag).queryParam("sort", "name,desc").queryParam("size", 2).queryParam("page", 2)
            .get("/api/workspaces").then()
            .statusCode(200).body("total", equalTo(6)).body("items.name", contains("z $tag", "b $tag"))
    }

    @Test
    fun `list refuses paging and sorting it cannot honour`() {
        given().queryParam("page", 0).get("/api/workspaces").then().statusCode(400).body("errors.field", hasItems("page"))
        given().queryParam("size", 201).get("/api/workspaces").then().statusCode(400).body("errors.field", hasItems("size"))
        given().queryParam("sort", "password,asc").get("/api/workspaces").then().statusCode(400).body("errors.field", hasItems("sort"))
    }
}
