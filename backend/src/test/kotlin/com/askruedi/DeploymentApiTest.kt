package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import org.hamcrest.CoreMatchers.equalTo
import org.hamcrest.CoreMatchers.hasItems
import org.hamcrest.Matchers.contains
import org.hamcrest.Matchers.containsInAnyOrder
import org.hamcrest.Matchers.hasSize
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

@QuarkusTest
class DeploymentApiTest {

    private lateinit var ws: String
    private val model get() = "/api/workspaces/$ws/model"
    private val systems get() = "$model/software-systems"
    private val containers get() = "$model/containers"
    private val envs get() = "$model/deployment-environments"
    private val nodes get() = "$model/deployment-nodes"
    private val infra get() = "$model/infrastructure-nodes"
    private val systemInstances get() = "$model/software-system-instances"
    private val containerInstances get() = "$model/container-instances"
    private val elements get() = "$model/elements"

    private lateinit var store: String
    private lateinit var web: String
    private lateinit var live: String

    @BeforeEach
    fun model() {
        ws = "dep-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Deployment test","key":"$ws"}""").then().statusCode(201)
        store = id(systems, """{"name":"Online Store"}""")
        web = id(containers, """{"name":"Web App","parent":"$store"}""")
        live = id(envs, """{"name":"Live"}""")
    }

    private fun post(path: String, body: String) = given().contentType(ContentType.JSON).body(body).post(path)
    private fun put(path: String, body: String) = given().contentType(ContentType.JSON).body(body).put(path)
    private fun id(path: String, body: String): String = post(path, body).then().statusCode(201).extract().path("id")

    @Test
    fun `an environment has a name and a description`() {
        post(envs, """{"name":"Staging","description":"Where releases are tried"}""").then().statusCode(201)
            .body("name", equalTo("Staging")).body("description", equalTo("Where releases are tried"))
            .body("workspace", equalTo(ws)).body("version", equalTo(1))
        post(envs, """{"name":"staging"}""").then().statusCode(409).body("code", equalTo("name_taken")).body("errors.field", hasItems("name"))
        post(envs, """{"name":" "}""").then().statusCode(400).body("errors.field", hasItems("name"))
        post(envs, """{"name":"X","description":"${"d".repeat(2001)}"}""").then().statusCode(400).body("errors.field", hasItems("description"))

        val record = given().get("$envs/$live").then().statusCode(200).extract().asString()
        put("$envs/$live", record).then().statusCode(200).body("version", equalTo(2))
        put("$envs/$live", """{"name":"Production","description":"The real thing","version":2}""").then().statusCode(200)
            .body("name", equalTo("Production")).body("version", equalTo(3))
        put("$envs/$live", """{"name":"Late","version":2}""").then().statusCode(409)
            .body("code", equalTo("stale_version")).body("current.name", equalTo("Production"))
        given().get(envs).then().body("total", equalTo(2)).body("items.name", contains("Production", "Staging"))
        given().queryParam("q", "stag").get(envs).then().body("total", equalTo(1))
    }

    @Test
    fun `nodes nest inside an environment and hold instances`() {
        val aws = post(nodes, """{"name":"AWS","environment":"$live"}""").then().statusCode(201)
            .body("kind", equalTo("deployment_node")).body("environment", equalTo(live))
            .body("instances", equalTo("1")).body("parent", equalTo(null as String?)).extract().path<String>("id")
        val eks = post(nodes, """{"name":"EKS","technology":"Kubernetes","parent":"$aws","instances":"1..N"}""").then()
            .statusCode(201).body("environment", equalTo(live)).body("instances", equalTo("1..N"))
            .body("technology", equalTo("Kubernetes")).extract().path<String>("id")
        post(containerInstances, """{"parent":"$eks","instanceOf":"$web"}""").then().statusCode(201)
            .body("kind", equalTo("container_instance")).body("name", equalTo("Web App"))
            .body("instanceOf", equalTo(web)).body("environment", equalTo(live)).body("parent", equalTo(eks))
        post(systemInstances, """{"parent":"$aws","instanceOf":"$store"}""").then().statusCode(201)
            .body("kind", equalTo("software_system_instance")).body("name", equalTo("Online Store"))
        post(infra, """{"name":"Load balancer","technology":"ALB","parent":"$aws"}""").then().statusCode(201)
            .body("kind", equalTo("infrastructure_node")).body("environment", equalTo(live))
            .body("instances", equalTo(null as String?))
    }

    @Test
    fun `a node needs an environment or a parent, and they must agree`() {
        val staging = id(envs, """{"name":"Staging"}""")
        val aws = id(nodes, """{"name":"AWS","environment":"$live"}""")
        post(nodes, """{"name":"Nowhere"}""").then().statusCode(400)
            .body("code", equalTo("validation_failed")).body("errors.field", hasItems("environment"))
        post(nodes, """{"name":"Lost","environment":"no-such-environment"}""").then().statusCode(400)
            .body("errors.field", hasItems("environment"))
        post(nodes, """{"name":"Torn","parent":"$aws","environment":"$staging"}""").then().statusCode(400)
            .body("errors.field", hasItems("environment"))
        post(nodes, """{"name":"Agreed","parent":"$aws","environment":"$live"}""").then().statusCode(201)
        post(nodes, """{"name":"In a system","parent":"$store"}""").then().statusCode(400).body("errors.field", hasItems("parent"))
        post(infra, """{"name":"Floating","environment":"$live"}""").then().statusCode(400).body("errors.field", hasItems("parent"))
        post(containers, """{"name":"Odd","parent":"$store","environment":"$live"}""").then().statusCode(400)
            .body("errors.field", hasItems("environment"))
    }

    @Test
    fun `instances is a number or a range`() {
        for ((n, value) in listOf("4", "0..1", "2..N", "10..10").withIndex()) {
            post(nodes, """{"name":"Node $n","environment":"$live","instances":"$value"}""").then().statusCode(201)
                .body("instances", equalTo(value))
        }
        for (value in listOf("many", "3..1", "-1", "1..", "..3", "1..n", "1.5")) {
            post(nodes, """{"name":"Bad $value","environment":"$live","instances":"$value"}""").then().statusCode(400)
                .body("errors.field", hasItems("instances"))
        }
        post("$model/people", """{"name":"Crowd","instances":"3"}""").then().statusCode(400).body("errors.field", hasItems("instances"))
        val node = id(nodes, """{"name":"Scaled","environment":"$live","instances":"2"}""")
        put("$nodes/$node", """{"name":"Scaled","environment":"$live","instances":"5","version":1}""").then().statusCode(200)
            .body("instances", equalTo("5"))
        put("$nodes/$node", """{"name":"Scaled","version":2}""").then().statusCode(200).body("instances", equalTo("1"))
    }

    @Test
    fun `an instance names a software system or a container of the matching kind`() {
        val aws = id(nodes, """{"name":"AWS","environment":"$live"}""")
        post(containerInstances, """{"parent":"$aws","instanceOf":"$store"}""").then().statusCode(400)
            .body("errors.field", hasItems("instanceOf"))
        post(systemInstances, """{"parent":"$aws","instanceOf":"$web"}""").then().statusCode(400)
            .body("errors.field", hasItems("instanceOf"))
        post(containerInstances, """{"parent":"$aws","instanceOf":"missing"}""").then().statusCode(400)
            .body("errors.field", hasItems("instanceOf"))
        post(containerInstances, """{"parent":"$aws"}""").then().statusCode(400).body("errors.field", hasItems("instanceOf"))
        post(containerInstances, """{"parent":"$aws","instanceOf":"$web","name":"My own name"}""").then().statusCode(400)
            .body("errors.field", hasItems("name"))
        post(containerInstances, """{"parent":"$aws","instanceOf":"$web","description":"Mine"}""").then().statusCode(400)
            .body("errors.field", hasItems("description"))
        post(containerInstances, """{"instanceOf":"$web"}""").then().statusCode(400).body("errors.field", hasItems("parent"))
        post(nodes, """{"name":"Typed","environment":"$live","instanceOf":"$web"}""").then().statusCode(400)
            .body("errors.field", hasItems("instanceOf"))
    }

    @Test
    fun `a node holds one instance of a thing`() {
        val aws = id(nodes, """{"name":"AWS","environment":"$live"}""")
        val other = id(nodes, """{"name":"Azure","environment":"$live"}""")
        id(containerInstances, """{"parent":"$aws","instanceOf":"$web"}""")
        post(containerInstances, """{"parent":"$aws","instanceOf":"$web"}""").then().statusCode(409)
            .body("code", equalTo("name_taken")).body("errors.field", hasItems("instanceOf"))
        post(containerInstances, """{"parent":"$other","instanceOf":"$web"}""").then().statusCode(201)
    }

    @Test
    fun `an instance follows the name of what it instantiates`() {
        val aws = id(nodes, """{"name":"AWS","environment":"$live"}""")
        val instance = id(containerInstances, """{"parent":"$aws","instanceOf":"$web"}""")
        put("$containers/$web", """{"name":"Storefront","parent":"$store","version":1}""").then().statusCode(200)
        given().get("$containerInstances/$instance").then().statusCode(200).body("name", equalTo("Storefront"))
        given().queryParam("instanceOf", web).get(containerInstances).then().body("items.name", contains("Storefront"))
        given().get(model).then().body("elements.findAll { it.kind == 'container_instance' }.name", contains("Storefront"))
    }

    @Test
    fun `put on an instance may echo its name and may move it`() {
        val aws = id(nodes, """{"name":"AWS","environment":"$live"}""")
        val azure = id(nodes, """{"name":"Azure","environment":"$live"}""")
        val instance = id(containerInstances, """{"parent":"$aws","instanceOf":"$web"}""")
        val record = given().get("$containerInstances/$instance").then().statusCode(200).extract().asString()
        put("$containerInstances/$instance", record).then().statusCode(200).body("version", equalTo(2))
        put("$containerInstances/$instance", """{"name":"Renamed","parent":"$aws","instanceOf":"$web","version":2}""").then()
            .statusCode(400).body("errors.field", hasItems("name"))
        put("$containerInstances/$instance", """{"parent":"$azure","version":2}""").then().statusCode(200)
            .body("parent", equalTo(azure)).body("name", equalTo("Web App"))
        put("$containerInstances/$instance", """{"parent":"$azure","instanceOf":"$store","version":3}""").then()
            .statusCode(400).body("errors.field", hasItems("instanceOf"))
    }

    @Test
    fun `node names are unique among siblings`() {
        val staging = id(envs, """{"name":"Staging"}""")
        val aws = id(nodes, """{"name":"AWS","environment":"$live"}""")
        post(nodes, """{"name":"aws","environment":"$live"}""").then().statusCode(409).body("code", equalTo("name_taken"))
        post(nodes, """{"name":"AWS","environment":"$staging"}""").then().statusCode(201)
        id(nodes, """{"name":"Zone","parent":"$aws"}""")
        post(nodes, """{"name":"zone","parent":"$aws"}""").then().statusCode(409)
        post(infra, """{"name":"Zone","parent":"$aws"}""").then().statusCode(201)
    }

    @Test
    fun `a deployment element stays in its environment`() {
        val staging = id(envs, """{"name":"Staging"}""")
        val aws = id(nodes, """{"name":"AWS","environment":"$live"}""")
        val zone = id(nodes, """{"name":"Zone","parent":"$aws"}""")
        val rack = id(nodes, """{"name":"Rack","parent":"$zone"}""")
        val elsewhere = id(nodes, """{"name":"Elsewhere","environment":"$staging"}""")
        val lb = id(infra, """{"name":"Load balancer","parent":"$zone"}""")

        put("$nodes/$zone", """{"name":"Zone","parent":"$elsewhere","version":1}""").then().statusCode(400)
            .body("errors.field", hasItems("parent"))
        put("$nodes/$zone", """{"name":"Zone","parent":"$rack","version":1}""").then().statusCode(400)
            .body("errors.field", hasItems("parent"))
        put("$nodes/$zone", """{"name":"Zone","parent":"$zone","version":1}""").then().statusCode(400)
            .body("errors.field", hasItems("parent"))
        put("$nodes/$zone", """{"name":"Zone","parent":"$aws","environment":"$staging","version":1}""").then().statusCode(400)
            .body("errors.field", hasItems("environment"))
        // To the top of its environment, and back under a node.
        put("$nodes/$zone", """{"name":"Zone","version":1}""").then().statusCode(200)
            .body("parent", equalTo(null as String?)).body("environment", equalTo(live))
        put("$nodes/$zone", """{"name":"Zone","parent":"$aws","version":2}""").then().statusCode(200).body("parent", equalTo(aws))
        put("$infra/$lb", """{"name":"Load balancer","parent":"$aws","version":1}""").then().statusCode(200).body("parent", equalTo(aws))
        put("$infra/$lb", """{"name":"Load balancer","parent":"$elsewhere","version":2}""").then().statusCode(400)
            .body("errors.field", hasItems("parent"))
    }

    @Test
    fun `deleting a container deletes its instances, and an environment everything in it`() {
        val aws = id(nodes, """{"name":"AWS","environment":"$live"}""")
        val webInstance = id(containerInstances, """{"parent":"$aws","instanceOf":"$web"}""")
        val storeInstance = id(systemInstances, """{"parent":"$aws","instanceOf":"$store"}""")
        val lb = id(infra, """{"name":"Load balancer","parent":"$aws"}""")

        given().delete("$containers/$web").then().statusCode(204)
        given().get("$containerInstances/$webInstance").then().statusCode(404)
        given().get("$systemInstances/$storeInstance").then().statusCode(200)

        given().delete("$envs/$live").then().statusCode(204)
        given().get("$envs/$live").then().statusCode(404).body("code", equalTo("not_found"))
        for (path in listOf("$nodes/$aws", "$systemInstances/$storeInstance", "$infra/$lb")) {
            given().get(path).then().statusCode(404)
        }
        given().get("$systems/$store").then().statusCode(200)
    }

    @Test
    fun `deleting a system deletes the instances of its containers`() {
        val aws = id(nodes, """{"name":"AWS","environment":"$live"}""")
        val webInstance = id(containerInstances, """{"parent":"$aws","instanceOf":"$web"}""")
        given().delete("$systems/$store").then().statusCode(204)
        given().get("$containerInstances/$webInstance").then().statusCode(404)
        given().get("$nodes/$aws").then().statusCode(200)
    }

    @Test
    fun `twenty nested nodes are deleted with the outermost`() {
        var parent = id(nodes, """{"name":"Level 1","environment":"$live"}""")
        val outermost = parent
        for (level in 2..20) parent = id(nodes, """{"name":"Level $level","parent":"$parent"}""")
        id(containerInstances, """{"parent":"$parent","instanceOf":"$web"}""")
        given().queryParam("environment", live).queryParam("size", 1).get(elements).then().body("total", equalTo(21))
        given().delete("$nodes/$outermost").then().statusCode(204)
        given().queryParam("environment", live).get(elements).then().body("total", equalTo(0))
    }

    @Test
    fun `twenty nested nodes go with their environment, and with their workspace`() {
        fun chain(environment: String) {
            var parent = id(nodes, """{"name":"Level 1","environment":"$environment"}""")
            for (level in 2..20) parent = id(nodes, """{"name":"Level $level","parent":"$parent"}""")
        }
        chain(live)
        given().delete("$envs/$live").then().statusCode(204)
        given().queryParam("kind", "deployment_node").get(elements).then().body("total", equalTo(0))

        chain(id(envs, """{"name":"Staging"}"""))
        given().delete("/api/workspaces/$ws").then().statusCode(204)
        given().get("/api/workspaces/$ws").then().statusCode(404)
    }

    @Test
    fun `a workspace with deeply nested nodes is deleted`() {
        // MySQL cascades at most 15 levels. Whether a cascade from the workspace goes that deep
        // depends on the order of the random ids; four chains of 50 make it all but certain.
        repeat(4) { chain ->
            var parent = id(nodes, """{"name":"Chain $chain","environment":"$live"}""")
            for (level in 2..50) parent = id(nodes, """{"name":"Level $level","parent":"$parent"}""")
        }
        given().delete("/api/workspaces/$ws").then().statusCode(204)
        given().get("/api/workspaces/$ws").then().statusCode(404)
    }

    @Test
    fun `search finds an instance by the name of what it instantiates, and by nothing else`() {
        val aws = id(nodes, """{"name":"AWS","environment":"$live"}""")
        val instance = id(containerInstances, """{"parent":"$aws","instanceOf":"$web"}""")
        given().queryParam("q", "web").get(elements).then()
            .body("total", equalTo(2)).body("items.id", containsInAnyOrder(web, instance))
        // An instance stores the id of what it instantiates; that must not be searchable as a name.
        given().queryParam("q", "-").get(elements).then().body("total", equalTo(0))
        given().queryParam("q", web.take(8)).get(elements).then().body("total", equalTo(0))
        given().queryParam("q", "web").get(containerInstances).then().body("items.id", contains(instance))
    }

    @Test
    fun `deployment comes with the whole model and filters elements`() {
        val staging = id(envs, """{"name":"Staging"}""")
        val aws = id(nodes, """{"name":"AWS","environment":"$live"}""")
        id(nodes, """{"name":"Laptop","environment":"$staging"}""")
        id(containerInstances, """{"parent":"$aws","instanceOf":"$web"}""")

        given().get(model).then().statusCode(200)
            .body("deploymentEnvironments.name", contains("Live", "Staging"))
            .body("elements", hasSize<Any>(5))
            .body("elements.kind", containsInAnyOrder("software_system", "container", "deployment_node", "deployment_node", "container_instance"))
        given().queryParam("environment", live).get(elements).then().body("total", equalTo(2))
        given().queryParam("environment", staging).get(nodes).then().body("items.name", contains("Laptop"))
        given().queryParam("parent", aws).get(containerInstances).then().body("total", equalTo(1))
        given().queryParam("kind", "deployment_node").get(elements).then().body("total", equalTo(2))
    }
}
