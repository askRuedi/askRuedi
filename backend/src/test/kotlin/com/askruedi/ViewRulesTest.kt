package com.askruedi

import com.askruedi.model.domain.Kind
import com.askruedi.views.domain.LineLayout
import com.askruedi.views.domain.Side
import com.askruedi.views.domain.ViewKind
import com.askruedi.views.domain.ViewLine
import com.askruedi.views.domain.ViewRules
import com.askruedi.views.domain.Link
import com.askruedi.views.domain.ModelSnapshot
import com.askruedi.views.domain.Node
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

/** The rules of the Views module on the shop model of the design: what fits a view, which lines it shows. */
class ViewRulesTest {

    private val shopNodes = listOf(
        Node("shopper", Kind.PERSON, null, "Shopper"),
        Node("support", Kind.PERSON, null, "Support Agent"),
        Node("store", Kind.SOFTWARE_SYSTEM, null, "Online Store"),
        Node("web", Kind.CONTAINER, "store", "Web App"),
        Node("orders", Kind.CONTAINER, "store", "Order Service"),
        Node("db", Kind.CONTAINER, "store", "Orders DB"),
        Node("checkout", Kind.COMPONENT, "orders", "Checkout Controller"),
        Node("payclient", Kind.COMPONENT, "orders", "Payment Client"),
        Node("back", Kind.SOFTWARE_SYSTEM, null, "Back Office"),
        Node("admin", Kind.CONTAINER, "back", "Admin UI"),
        Node("pp", Kind.SOFTWARE_SYSTEM, null, "Payment Provider"),
        Node("mail", Kind.SOFTWARE_SYSTEM, null, "Mail Service"),
    )

    private val r1 = Link("r1", "shopper", "web")
    private val r2 = Link("r2", "web", "orders")
    private val r3 = Link("r3", "checkout", "db")
    private val r4 = Link("r4", "payclient", "pp")
    private val r5 = Link("r5", "support", "admin")
    private val r6 = Link("r6", "admin", "orders")
    private val r7 = Link("r7", "store", "pp")
    private val r8 = Link("r8", "checkout", "payclient")
    private val r9 = Link("r9", "web", "checkout")
    private val shopLinks = listOf(r1, r2, r3, r4, r5, r6, r7, r8, r9)

    private val shop = ModelSnapshot(shopNodes, shopLinks)

    private val landscape = setOf("shopper", "support", "store", "back", "pp", "mail")
    private val context = setOf("store", "shopper", "pp", "back")
    private val containers = setOf("web", "orders", "db", "shopper", "pp", "back")
    private val components = setOf("checkout", "payclient", "db", "web", "pp")

    @Test
    fun `each kind fits what the table says`() {
        assertEquals(landscape, ViewRules.fits(ViewKind.SYSTEM_LANDSCAPE, null, shop))
        assertEquals(context, ViewRules.fits(ViewKind.SYSTEM_CONTEXT, "store", shop))
        assertEquals(containers, ViewRules.fits(ViewKind.CONTAINER, "store", shop))
        assertEquals(components, ViewRules.fits(ViewKind.COMPONENT, "orders", shop))
    }

    @Test
    fun `a relationship that ends at the scope itself does not count on a container or component view`() {
        val withoutR9 = ModelSnapshot(shopNodes, shopLinks - r9)
        val fits = ViewRules.fits(ViewKind.COMPONENT, "orders", withoutR9)
        assertTrue("web" !in fits)
        // r2 ends at Order Service itself, r6 comes from Admin UI to it: neither brings anything in.
        assertTrue("admin" !in fits && "back" !in fits)
        assertTrue("admin" !in ViewRules.fits(ViewKind.COMPONENT, "orders", shop))
        // The same on a container diagram: a link from the scope system itself brings nothing in.
        val fromStore = ModelSnapshot(shopNodes, shopLinks + Link("r11", "store", "web"))
        assertEquals(containers, ViewRules.fits(ViewKind.CONTAINER, "store", fromStore))
    }

    @Test
    fun `lines of the landscape`() {
        val lines = ViewRules.lines(landscape, shop)
        assertEquals(
            listOf(
                ViewLine("derived:back:store", "back", "store", listOf("r6"), true),
                ViewLine("derived:shopper:store", "shopper", "store", listOf("r1"), true),
                ViewLine("derived:support:back", "support", "back", listOf("r5"), true),
                ViewLine("r7", "store", "pp", listOf("r7"), false),
            ),
            lines,
        )
        assertTrue(lines.none { "r4" in it.relationships })
    }

    @Test
    fun `lines of the container view`() {
        val lines = ViewRules.lines(containers, shop)
        assertEquals(
            listOf(
                ViewLine("derived:back:orders", "back", "orders", listOf("r6"), true),
                ViewLine("derived:orders:db", "orders", "db", listOf("r3"), true),
                ViewLine("derived:orders:pp", "orders", "pp", listOf("r4"), true),
                ViewLine("r1", "shopper", "web", listOf("r1"), false),
                ViewLine("r2", "web", "orders", listOf("r2"), false),
            ),
            lines,
        )
        assertTrue(lines.none { it.id == "derived:web:orders" })
    }

    @Test
    fun `a derived line stands for several`() {
        val r10 = Link("r10", "web", "pp")
        val model = ModelSnapshot(shopNodes, shopLinks - r7 + r10)
        val line = ViewRules.lines(landscape, model).single { it.source == "store" && it.target == "pp" }
        assertEquals("derived:store:pp", line.id)
        assertTrue(line.derived)
        assertEquals(listOf("r10", "r4"), line.relationships)
    }

    @Test
    fun `stored sides land on the line of exactly that relationship`() {
        val onR7 = ViewRules.lines(landscape, shop, mapOf("r7" to LineLayout(Side.BOTTOM, 50, Side.TOP, 50)))
        val r7Line = onR7.single { it.id == "r7" }
        assertEquals(Side.BOTTOM, r7Line.sourceSide)
        assertEquals(Side.TOP, r7Line.targetSide)
        assertTrue(onR7.filter { it.id != "r7" }.all { it.sourceSide == null && it.targetSide == null })

        // r4 is hidden behind r7, so its sides belong to no line.
        val onR4 = ViewRules.lines(landscape, shop, mapOf("r4" to LineLayout(Side.LEFT, 50, Side.RIGHT, 50)))
        assertTrue(onR4.all { it.sourceSide == null && it.targetSide == null })

        // A derived line that stands for exactly one relationship takes that relationship's sides.
        val onR3 = ViewRules.lines(containers, shop, mapOf("r3" to LineLayout(sourceSide = Side.RIGHT, sourceAt = 50)))
        assertEquals(Side.RIGHT, onR3.single { it.id == "derived:orders:db" }.sourceSide)
        assertNull(onR3.single { it.id == "derived:orders:db" }.targetSide)
    }

    @Test
    fun `refusal`() {
        // a component on a landscape, a deployment node anywhere
        assertNotNull(ViewRules.refusal(ViewKind.SYSTEM_LANDSCAPE, null, landscape, "checkout", shop))
        val deployed = ModelSnapshot(shopNodes + Node("prod", Kind.DEPLOYMENT_NODE, null, "Production"), shopLinks)
        for (kind in ViewKind.entries) {
            val scope = when (kind.scopeKind) { null -> null; Kind.SOFTWARE_SYSTEM -> "store"; else -> "orders" }
            assertNotNull(ViewRules.refusal(kind, scope, emptySet(), "prod", deployed), kind.wire)
        }
        // Web App on a landscape that shows Online Store
        assertNotNull(ViewRules.refusal(ViewKind.SYSTEM_LANDSCAPE, null, landscape, "web", shop))
        // Online Store on a view that shows Web App
        assertNotNull(ViewRules.refusal(ViewKind.COMPONENT, "orders", components, "store", shop))
        // the scope on its own container view, and on its own component view
        assertNotNull(ViewRules.refusal(ViewKind.CONTAINER, "store", containers, "store", shop))
        assertNotNull(ViewRules.refusal(ViewKind.COMPONENT, "orders", components, "orders", shop))
        // Online Store on the components of Order Service
        assertNotNull(ViewRules.refusal(ViewKind.COMPONENT, "orders", setOf("checkout"), "store", shop))
        // an id that is not in the model
        assertNotNull(ViewRules.refusal(ViewKind.SYSTEM_LANDSCAPE, null, landscape, "nobody", shop))
        // a person on a landscape is fine
        assertNull(ViewRules.refusal(ViewKind.SYSTEM_LANDSCAPE, null, setOf("store"), "shopper", shop))
    }

    @Test
    fun `refusal names the ancestor that is already on the view`() {
        val withCart = ModelSnapshot(shopNodes + Node("cart", Kind.COMPONENT, "web", "Cart"), shopLinks)
        assertEquals(
            "Cart is part of Web App, which is already on this view.",
            ViewRules.refusal(ViewKind.COMPONENT, "orders", setOf("web"), "cart", withCart),
        )
        assertEquals(
            "Cart is part of Web App and is already on this view.",
            ViewRules.refusal(ViewKind.COMPONENT, "orders", setOf("cart"), "web", withCart),
        )
        assertNull(ViewRules.refusal(ViewKind.COMPONENT, "orders", setOf("db"), "web", withCart))
    }

    @Test
    fun `conflicts`() {
        assertEquals(emptySet<String>(), ViewRules.conflicts(ViewKind.CONTAINER, "store", containers, shop))
        assertEquals(emptySet<String>(), ViewRules.conflicts(ViewKind.COMPONENT, "orders", components, shop))

        val webInPayment = ModelSnapshot(shopNodes.map { if (it.id == "web") it.copy(parent = "pp") else it }, shopLinks)
        assertEquals(setOf("web"), ViewRules.conflicts(ViewKind.CONTAINER, "store", containers, webInPayment))

        val ordersInBack = ModelSnapshot(shopNodes.map { if (it.id == "orders") it.copy(parent = "back") else it }, shopLinks)
        assertEquals(setOf("back"), ViewRules.conflicts(ViewKind.COMPONENT, "orders", components + "back", ordersInBack))
    }

    @Test
    fun `wire names parse`() {
        assertEquals(ViewKind.SYSTEM_CONTEXT, ViewKind.parse("system_context"))
        assertNull(ViewKind.parse("deployment"))
        assertEquals(Side.LEFT, Side.parse("left"))
        assertNull(Side.parse("middle"))
    }
}
