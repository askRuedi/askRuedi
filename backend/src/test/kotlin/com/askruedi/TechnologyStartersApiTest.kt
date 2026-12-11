package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import org.hamcrest.CoreMatchers.equalTo
import org.hamcrest.CoreMatchers.hasItem
import org.hamcrest.CoreMatchers.hasItems
import org.hamcrest.CoreMatchers.not
import org.hamcrest.Matchers.contains
import org.hamcrest.Matchers.empty
import org.hamcrest.Matchers.greaterThanOrEqualTo
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.CyclicBarrier
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/** Suggested technologies: what a workspace is offered, and what adding one does. */
@QuarkusTest
class TechnologyStartersApiTest {

    private lateinit var ws: String
    private val techs get() = "/api/workspaces/$ws/technologies"
    private val starters get() = "$techs/starters"

    @BeforeEach
    fun workspace() {
        ws = "start-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Starter test","key":"$ws"}""").then().statusCode(201)
    }

    private fun post(path: String, body: String = "") = given().contentType(ContentType.JSON).body(body).post(path)
    private fun get(path: String) = given().get(path)
    private fun tech(body: String): String = post(techs, body).then().statusCode(201).extract().path("id")
    private fun names(): List<String> = get("$techs?size=200").then().statusCode(200).extract().path("items.name")

    @Test
    fun `an empty workspace stays empty until something is added, and is offered every starter`() {
        get(starters).then().statusCode(200).body("items.size()", greaterThanOrEqualTo(30))
            .body("items[0].name", equalTo("Java")).body("items.name", hasItems("Angular", "PostgreSQL", "Kubernetes"))
        get("$starters?q=ang").then().statusCode(200)
            // Names that start with the text first, by name; then those that merely contain it (Django, Golang).
            .body("items.name", contains("Angular", "Angular Material", "AngularJS", "Django", "Go"))
            .body("items[0].key", equalTo("angular")).body("items[0].icon", equalTo("devicon:angular"))
            .body("items[0].category", equalTo("framework_library"))
        // Looking is not adding.
        assertEquals(emptyList<String>(), names())
        get("/api/workspaces/nope/technologies/starters").then().statusCode(404)
    }

    @Test
    fun `adding a starter makes one ordinary technology, and adding it again answers the same one`() {
        val id: String = post("$starters/angular").then().statusCode(201)
            .body("name", equalTo("Angular")).body("category", equalTo("framework_library"))
            .body("icon", equalTo("devicon:angular")).body("starter", equalTo("angular"))
            .body("lifecycle", equalTo("unknown")).body("radar", equalTo("unclassified"))
            .body("website", equalTo("https://angular.dev")).body("version", equalTo(1))
            .extract().path("id")
        post("$starters/angular").then().statusCode(200).body("id", equalTo(id)).body("version", equalTo(1))
        assertEquals(listOf("Angular"), names())

        // It has moved to the catalogue; the other Angulars are still offered, each its own technology.
        get("$starters?q=angu").then().body("items.name", contains("Angular Material", "AngularJS"))
        val js: String = post("$starters/angularjs").then().statusCode(201).body("name", equalTo("AngularJS")).extract().path("id")
        assertEquals(false, js == id)

        // It is the workspace's own now: every field can change, and it can be assigned and deleted like any other.
        val sys: String = post("/api/workspaces/$ws/model/software-systems", """{"name":"Shop","technologies":["$id"]}""")
            .then().statusCode(201).body("technology", equalTo("Angular")).extract().path("id")
        given().contentType(ContentType.JSON).body("""{"name":"Angular 19","lifecycle":"active","version":1}""").put("$techs/$id")
            .then().statusCode(200).body("name", equalTo("Angular 19")).body("icon", equalTo(null as String?)).body("starter", equalTo("angular"))
        get("/api/workspaces/$ws/model/software-systems/$sys").then().body("technology", equalTo("Angular 19"))
        // Renamed, it is still the Angular that was added: not offered again, and adding answers it.
        get("$starters?q=angular").then().body("items.name", not(hasItem("Angular")))
        post("$starters/angular").then().statusCode(200).body("id", equalTo(id)).body("name", equalTo("Angular 19"))

        post("$starters/no-such-starter").then().statusCode(404).body("code", equalTo("not_found"))
    }

    @Test
    fun `a technology the workspace already has wins, and nothing of it is overwritten`() {
        val own = tech("""{"name":"angular","description":"Ours","category":"tool","lifecycle":"deprecated","radar":"hold","icon":"globe"}""")
        get("$starters?q=angular").then().body("items.name", not(hasItem("Angular"))).body("items.name", hasItems("AngularJS"))
        post("$starters/angular").then().statusCode(200).body("id", equalTo(own))
            .body("name", equalTo("angular")).body("description", equalTo("Ours")).body("category", equalTo("tool"))
            .body("lifecycle", equalTo("deprecated")).body("radar", equalTo("hold")).body("icon", equalTo("globe"))
            .body("starter", equalTo(null as String?)).body("version", equalTo(1))
        assertEquals(listOf("angular"), names())
    }

    @Test
    fun `an alias settles it only when one technology has it`() {
        // One technology that is also called PostgreSQL: that is the one.
        val pg = tech("""{"name":"Postgres 16","aliases":["PostgreSQL"]}""")
        get("$starters?q=postgres").then().body("items", empty<Any>())
        post("$starters/postgresql").then().statusCode(200).body("id", equalTo(pg)).body("name", equalTo("Postgres 16"))

        // Two that are both called Kafka: which one is meant is not Ruedi's to say, so the starter stays on offer
        // and adding it makes a third, clearly named one.
        tech("""{"name":"Event bus","aliases":["Kafka"]}""")
        tech("""{"name":"Audit stream","aliases":["kafka"]}""")
        get("$starters?q=kafka").then().body("items.name", contains("Kafka"))
        get("$techs?q=kafka").then().body("items.name", hasItems("Event bus", "Audit stream"))
        post("$starters/apachekafka").then().statusCode(201).body("name", equalTo("Kafka"))
        assertEquals(listOf("Audit stream", "Event bus", "Kafka", "Postgres 16"), names())
    }

    @Test
    fun `a name a starter has can still be created from scratch, and then is the technology`() {
        // Nothing is picked for the caller: creating "React" by hand gives a bare technology.
        val react = tech("""{"name":"React"}""")
        get("$techs/$react").then().body("icon", equalTo(null as String?)).body("category", equalTo(null as String?)).body("starter", equalTo(null as String?))
        get("$starters?q=react").then().body("items.name", not(hasItem("React")))
        // A name that merely looks like a starter's is its own technology.
        tech("""{"name":"ang"}""")
        get("$starters?q=angu").then().body("items.name", contains("Angular", "Angular Material", "AngularJS"))
    }

    @Test
    fun `a starter's aliases come with it, so a text that names one finds it`() {
        val pg: String = post("$starters/postgresql").then().statusCode(201).body("aliases", contains("Postgres")).extract().path("id")
        post("/api/workspaces/$ws/model/software-systems", """{"name":"Shop","technology":"postgres"}""")
            .then().statusCode(201).body("technologies", contains(pg)).body("technology", equalTo("PostgreSQL"))
        assertEquals(listOf("PostgreSQL"), names())
    }

    @Test
    fun `the same starter added by many at once gives one technology and no error`() {
        repeat(5) {
            val key = listOf("angular", "react", "kubernetes", "postgresql", "docker")[it]
            val barrier = CyclicBarrier(6)
            val pool = Executors.newFixedThreadPool(6)
            val answers = ConcurrentLinkedQueue<Pair<Int, String?>>()
            repeat(6) {
                pool.submit {
                    barrier.await()
                    val response = post("$starters/$key")
                    answers += response.statusCode to response.then().extract().path<String?>("id")
                }
            }
            pool.shutdown()
            pool.awaitTermination(60, TimeUnit.SECONDS)
            assertEquals(6, answers.size)
            assertEquals(1, answers.count { it.first == 201 }, "$answers")
            assertEquals(5, answers.count { it.first == 200 }, "$answers")
            assertEquals(1, answers.map { it.second }.toSet().size, "$answers")
        }
        assertEquals(5, names().size)
    }

    @Test
    fun `starters stay in their workspace`() {
        post("$starters/angular").then().statusCode(201)
        val other = "start-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Other","key":"$other"}""").then().statusCode(201)
        get("/api/workspaces/$other/technologies/starters?q=angular").then().body("items.name", hasItem("Angular"))
        get("/api/workspaces/$other/technologies").then().body("total", equalTo(0))
    }
}
