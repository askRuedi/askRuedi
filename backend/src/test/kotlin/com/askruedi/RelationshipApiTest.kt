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
class RelationshipApiTest {

    private lateinit var ws: String
    private val model get() = "/api/workspaces/$ws/model"
    private val people get() = "$model/people"
    private val systems get() = "$model/software-systems"
    private val containers get() = "$model/containers"
    private val components get() = "$model/components"
    private val rels get() = "$model/relationships"

    private lateinit var customer: String
    private lateinit var store: String
    private lateinit var web: String
    private lateinit var basket: String
    private lateinit var payments: String

    @BeforeEach
    fun model() {
        ws = "rel-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Relationship test","key":"$ws"}""").then().statusCode(201)
        customer = id(people, """{"name":"Customer","location":"external"}""")
        store = id(systems, """{"name":"Online Store"}""")
        web = id(containers, """{"name":"Web App","parent":"$store"}""")
        basket = id(components, """{"name":"Basket","parent":"$web"}""")
        payments = id(systems, """{"name":"Payment Provider","location":"external"}""")
    }

    private fun post(path: String, body: String) = given().contentType(ContentType.JSON).body(body).post(path)
    private fun put(path: String, body: String) = given().contentType(ContentType.JSON).body(body).put(path)
    private fun id(path: String, body: String): String = post(path, body).then().statusCode(201).extract().path("id")
    private fun rel(source: String, target: String, description: String? = null): String =
        id(rels, """{"source":"$source","target":"$target"${description?.let { ""","description":"$it"""" } ?: ""}}""")

    @Test
    fun `a relationship points from one element to another and carries a label`() {
        post(rels, """{"source":"$customer","target":"$store","description":"Buys books","technology":"HTTPS"}""").then()
            .statusCode(201).body("source", equalTo(customer)).body("target", equalTo(store))
            .body("description", equalTo("Buys books")).body("technology", equalTo("HTTPS"))
            .body("workspace", equalTo(ws)).body("version", equalTo(1))
        post(rels, """{"source":"$store","target":"$payments"}""").then().statusCode(201)
            .body("description", equalTo(null as String?)).body("technology", equalTo(null as String?))
    }

    @Test
    fun `the same pair needs a different description`() {
        post(rels, """{"source":"$customer","target":"$store","description":"Uses"}""").then().statusCode(201)
        post(rels, """{"source":"$customer","target":"$store","description":"  uses "}""").then()
            .statusCode(409).contentType("application/problem+json").body("code", equalTo("relationship_exists"))
        post(rels, """{"source":"$customer","target":"$store","description":"Pays"}""").then().statusCode(201)
        post(rels, """{"source":"$store","target":"$customer"}""").then().statusCode(201)
        post(rels, """{"source":"$store","target":"$customer","description":""}""").then().statusCode(409)
    }

    @Test
    fun `people, systems, containers and components may all connect`() {
        // A second branch, so that every pair of kinds exists without one end being inside the other.
        val api = id(containers, """{"name":"API","parent":"$payments"}""")
        val ledger = id(components, """{"name":"Ledger","parent":"$api"}""")
        val clerk = id(people, """{"name":"Clerk"}""")
        val left = listOf(customer, store, web, basket)
        val right = listOf(clerk, payments, api, ledger)
        for (source in left) for (target in right) {
            post(rels, """{"source":"$source","target":"$target"}""").then().statusCode(201)
            post(rels, """{"source":"$target","target":"$source"}""").then().statusCode(201)
        }
        given().queryParam("size", 1).get(rels).then().body("total", equalTo(32))
    }

    @Test
    fun `an element cannot point at itself or at its own ancestor or descendant`() {
        post(rels, """{"source":"$store","target":"$store"}""").then().statusCode(400)
            .body("code", equalTo("validation_failed")).body("errors.field", hasItems("target"))
        post(rels, """{"source":"$web","target":"$store"}""").then().statusCode(400).body("errors.field", hasItems("target"))
        post(rels, """{"source":"$store","target":"$basket"}""").then().statusCode(400).body("errors.field", hasItems("target"))
        post(rels, """{"source":"$basket","target":"$web"}""").then().statusCode(400).body("errors.field", hasItems("target"))
    }

    @Test
    fun `both ends must exist in the workspace`() {
        post(rels, """{"source":"no-such-id","target":"$store"}""").then().statusCode(400).body("errors.field", hasItems("source"))
        val other = "rel-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Other","key":"$other"}""").then().statusCode(201)
        val foreign = id("/api/workspaces/$other/model/people", """{"name":"Stranger"}""")
        post(rels, """{"source":"$customer","target":"$foreign"}""").then().statusCode(400).body("errors.field", hasItems("target"))
        post(rels, """{"target":"$store"}""").then().statusCode(400).body("errors.field", hasItems("source"))
    }

    @Test
    fun `description and technology are limited`() {
        post(rels, """{"source":"$customer","target":"$store","description":"${"d".repeat(2001)}"}""").then().statusCode(400)
            .body("errors.field", hasItems("description"))
        post(rels, """{"source":"$customer","target":"$store","technology":"${"t".repeat(256)}"}""").then().statusCode(400)
            .body("errors.field", hasItems("technology"))
        post(rels, """{"source":"$customer","target":"$store","description":"${"d".repeat(2000)}","technology":"${"t".repeat(255)}"}""")
            .then().statusCode(201)
    }

    @Test
    fun `an update can change both ends and is checked again`() {
        val r = rel(customer, store, "Uses")
        put("$rels/$r", """{"source":"$customer","target":"$web","description":"Shops","technology":"HTTPS","version":1}""").then()
            .statusCode(200).body("target", equalTo(web)).body("description", equalTo("Shops")).body("version", equalTo(2))
        put("$rels/$r", """{"source":"$store","target":"$web","version":2}""").then().statusCode(400)
            .body("errors.field", hasItems("target"))
        put("$rels/$r", """{"source":"$customer","target":"$web","version":1}""").then().statusCode(409)
            .body("code", equalTo("stale_version")).body("current.description", equalTo("Shops")).body("current.version", equalTo(2))
        put("$rels/$r", """{"source":"$customer","target":"$web","version":2}""").then().statusCode(200)
            .body("description", equalTo(null as String?)).body("technology", equalTo(null as String?))
        put("$rels/$r", """{"source":"$customer","target":"$web"}""").then().statusCode(400).body("errors.field", hasItems("version"))
    }

    @Test
    fun `put accepts the relationship that get returned, and keeps its own description`() {
        val r = rel(customer, store, "Uses")
        val record = given().get("$rels/$r").then().statusCode(200).extract().asString()
        put("$rels/$r", record).then().statusCode(200).body("version", equalTo(2)).body("description", equalTo("Uses"))
        rel(customer, store, "Pays")
        put("$rels/$r", """{"source":"$customer","target":"$store","description":"pays","version":2}""").then()
            .statusCode(409).body("code", equalTo("relationship_exists"))
    }

    @Test
    fun `relationships are filtered by either end`() {
        rel(customer, store, "Buys books")
        rel(store, payments, "Takes payments")
        rel(customer, payments, "Gets refunds")

        given().get(rels).then().statusCode(200).body("total", equalTo(3))
            .body("items.description", contains("Buys books", "Gets refunds", "Takes payments"))
        given().queryParam("source", customer).get(rels).then().body("total", equalTo(2))
        given().queryParam("target", payments).get(rels).then().body("total", equalTo(2))
        given().queryParam("element", store).get(rels).then().body("total", equalTo(2))
        given().queryParam("q", "PAYMENTS").get(rels).then().body("items.description", contains("Takes payments"))
        given().queryParam("sort", "description,desc").queryParam("size", 1).get(rels).then()
            .body("items.description", contains("Takes payments"))
        given().queryParam("sort", "name,asc").get(rels).then().statusCode(400).body("errors.field", hasItems("sort"))
    }

    @Test
    fun `a relationship can be deleted`() {
        val r = rel(customer, store)
        given().delete("$rels/$r").then().statusCode(204)
        given().get("$rels/$r").then().statusCode(404).body("code", equalTo("not_found"))
        given().delete("$rels/$r").then().statusCode(404)
    }

    @Test
    fun `deleting an element deletes the relationships of everything inside it`() {
        val fromInside = rel(basket, payments, "Charges cards")
        val unrelated = rel(customer, payments)
        given().delete("$systems/$store").then().statusCode(204)
        given().get("$rels/$fromInside").then().statusCode(404)
        given().get("$rels/$unrelated").then().statusCode(200)
    }

    @Test
    fun `a move is refused when it would connect an element with its own ancestor`() {
        // The component inside Web App points at the payment provider; Web App itself has no relationship.
        rel(basket, payments, "Charges cards")
        put("$containers/$web", """{"name":"Web App","parent":"$payments","version":1}""").then().statusCode(400)
            .body("code", equalTo("validation_failed")).body("errors.field", hasItems("parent"))
        given().get("$containers/$web").then().body("parent", equalTo(store)).body("version", equalTo(1))

        val third = id(systems, """{"name":"Back Office"}""")
        put("$containers/$web", """{"name":"Web App","parent":"$third","version":1}""").then().statusCode(200)
    }

    @Test
    fun `deployment elements connect as Structurizr allows`() {
        val envs = "$model/deployment-environments"
        val nodes = "$model/deployment-nodes"
        val infra = "$model/infrastructure-nodes"
        val live = id(envs, """{"name":"Live"}""")
        val staging = id(envs, """{"name":"Staging"}""")
        val nodeA = id(nodes, """{"name":"A","environment":"$live"}""")
        val nodeB = id(nodes, """{"name":"B","environment":"$live"}""")
        val inner = id(nodes, """{"name":"Inner","parent":"$nodeA"}""")
        val lb = id(infra, """{"name":"Load balancer","parent":"$nodeA"}""")
        val dns = id(infra, """{"name":"DNS","parent":"$nodeB"}""")
        val api = id(containers, """{"name":"API","parent":"$store"}""")
        val webInstance = id("$model/container-instances", """{"parent":"$nodeA","instanceOf":"$web"}""")
        val apiInstance = id("$model/container-instances", """{"parent":"$nodeB","instanceOf":"$api"}""")
        val systemInstance = id("$model/software-system-instances", """{"parent":"$nodeB","instanceOf":"$payments"}""")
        val stagingNode = id(nodes, """{"name":"A","environment":"$staging"}""")
        val lbInStaging = id(infra, """{"name":"Load balancer","parent":"$stagingNode"}""")

        fun rel(s: String, t: String) = post(rels, """{"source":"$s","target":"$t"}""").then()
        // What Structurizr permits.
        rel(nodeA, nodeB).statusCode(201)
        rel(lb, nodeB).statusCode(201)
        rel(lb, dns).statusCode(201)
        rel(lb, webInstance).statusCode(201)
        rel(lb, systemInstance).statusCode(201)
        rel(webInstance, lb).statusCode(201)
        rel(systemInstance, lb).statusCode(201)
        // What it does not: instances follow their containers' relationships, nodes only point at nodes.
        rel(webInstance, apiInstance).statusCode(400).body("code", equalTo("validation_failed")).body("errors.field", hasItems("target"))
        rel(nodeA, lb).statusCode(400).body("errors.field", hasItems("target"))
        rel(nodeA, webInstance).statusCode(400)
        rel(webInstance, nodeA).statusCode(400)
        // The static model and the deployment do not mix.
        rel(customer, nodeA).statusCode(400).body("errors.field", hasItems("target"))
        rel(nodeA, store).statusCode(400)
        rel(lb, web).statusCode(400)
        rel(web, lb).statusCode(400)
        // Both ends in one environment.
        rel(lb, lbInStaging).statusCode(400).body("errors.field", hasItems("target"))
        rel(nodeA, stagingNode).statusCode(400).body("errors.field", hasItems("target"))
        // A node and what is inside it.
        rel(nodeA, inner).statusCode(400).body("errors.field", hasItems("target"))
        rel(lb, nodeA).statusCode(400).body("errors.field", hasItems("target"))

        given().delete("$envs/$live").then().statusCode(204)
        given().queryParam("size", 1).get(rels).then().body("total", equalTo(0))
    }

    @Test
    fun `the whole model comes in one read`() {
        rel(customer, store, "Buys books")
        given().get(model).then().statusCode(200)
            .body("elements", hasSize<Any>(5)).body("relationships", hasSize<Any>(1))
            .body("elements.kind", contains("person", "software_system", "software_system", "container", "component"))
            .body("relationships[0].description", equalTo("Buys books"))
        given().get("/api/workspaces/nope/model").then().statusCode(404)
    }
}
