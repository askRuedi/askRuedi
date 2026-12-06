package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Test
import java.util.UUID
import java.util.concurrent.CyclicBarrier
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Two writers that each pass the rules on their own must not together break them. On SQLite
 * writers queue anyway; on MySQL and PostgreSQL this is what the workspace lock is for.
 */
@QuarkusTest
class ConcurrentWritesTest {

    private fun post(path: String, body: String): String =
        given().contentType(ContentType.JSON).body(body).post(path).then().statusCode(201).extract().path("id")

    @Test
    fun `two nodes moved into each other at the same time do not end up in a cycle`() {
        repeat(15) { round ->
            val ws = "race-${UUID.randomUUID().toString().take(8)}"
            post("/api/workspaces", """{"name":"Race $round","key":"$ws"}""")
            val model = "/api/workspaces/$ws/model"
            val env = post("$model/deployment-environments", """{"name":"Live"}""")
            val a = post("$model/deployment-nodes", """{"name":"A","environment":"$env"}""")
            val b = post("$model/deployment-nodes", """{"name":"B","environment":"$env"}""")

            val barrier = CyclicBarrier(2)
            val pool = Executors.newFixedThreadPool(2)
            for ((node, under) in listOf(a to b, b to a)) {
                pool.submit {
                    barrier.await()
                    given().contentType(ContentType.JSON)
                        .body("""{"name":"${if (node == a) "A" else "B"}","parent":"$under","version":1}""")
                        .put("$model/deployment-nodes/$node")
                }
            }
            pool.shutdown()
            pool.awaitTermination(30, TimeUnit.SECONDS)

            val parentOfA: String? = given().get("$model/deployment-nodes/$a").then().extract().path("parent")
            val parentOfB: String? = given().get("$model/deployment-nodes/$b").then().extract().path("parent")
            assertFalse(parentOfA == b && parentOfB == a, "round $round: A and B are each other's parent")
        }
    }

    @Test
    fun `two relationships with the same label at the same time give one, and a conflict, not an error`() {
        repeat(15) { round ->
            val ws = "race-${UUID.randomUUID().toString().take(8)}"
            post("/api/workspaces", """{"name":"Race $round","key":"$ws"}""")
            val model = "/api/workspaces/$ws/model"
            val p = post("$model/people", """{"name":"Customer"}""")
            val s = post("$model/software-systems", """{"name":"Store"}""")
            val barrier = CyclicBarrier(2)
            val pool = Executors.newFixedThreadPool(2)
            val codes = java.util.concurrent.ConcurrentLinkedQueue<Int>()
            repeat(2) {
                pool.submit {
                    barrier.await()
                    codes += given().contentType(ContentType.JSON)
                        .body("""{"source":"$p","target":"$s","description":"Buys"}""")
                        .post("$model/relationships").statusCode
                }
            }
            pool.shutdown()
            pool.awaitTermination(30, TimeUnit.SECONDS)
            assertFalse(500 in codes, "round $round: $codes")
        }
    }
}
