package com.askruedi

import com.askruedi.model.domain.Hierarchy
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.Timeout
import java.util.concurrent.TimeUnit

class HierarchyTest {

    @Test
    fun `ancestors and descendants follow the parent links`() {
        val h = Hierarchy(mapOf("sys" to null, "web" to "sys", "basket" to "web"))
        assertEquals(listOf("web", "sys"), h.ancestors("basket"))
        assertEquals(listOf(listOf("web"), listOf("basket")), h.descendantsByDepth("sys"))
        assertTrue(h.isAncestor("sys", "basket"))
    }

    @Test
    @Timeout(5, unit = TimeUnit.SECONDS)
    fun `a cycle in the links, which the rules forbid, does not hang anything`() {
        val h = Hierarchy(mapOf("a" to "b", "b" to "a", "c" to "a"))
        assertEquals(listOf("a", "b"), h.ancestors("c"))
        assertEquals(listOf("b"), h.ancestors("a"))
        assertTrue(h.descendants("a").size <= 3)
    }
}
