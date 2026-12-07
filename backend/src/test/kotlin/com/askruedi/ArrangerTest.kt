package com.askruedi

import com.askruedi.views.domain.Arranger
import com.askruedi.views.domain.Arranger.Companion.CARD_HEIGHT
import com.askruedi.views.domain.Arranger.Companion.CARD_WIDTH
import com.askruedi.views.domain.Arranger.Companion.FRAME_HEADER
import com.askruedi.views.domain.Arranger.Companion.FRAME_PADDING
import com.askruedi.views.domain.Arranger.Companion.LAYER_GAP
import com.askruedi.views.domain.Card
import com.askruedi.views.domain.Placed
import com.askruedi.views.domain.Point
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTimeout
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.function.ThrowingSupplier
import java.time.Duration

/** Placing cards on the container and component views of the shop model of the design. */
class ArrangerTest {

    private val arranger = Arranger()

    private val containerView = listOf(
        Card("Web App", listOf("Online Store")),
        Card("Order Service", listOf("Online Store")),
        Card("Orders DB", listOf("Online Store")),
        Card("Shopper"),
        Card("Payment Provider"),
        Card("Back Office"),
    )
    private val containerLines = listOf(
        "Shopper" to "Web App",
        "Web App" to "Order Service",
        "Order Service" to "Orders DB",
        "Order Service" to "Payment Provider",
        "Back Office" to "Order Service",
    )

    private val componentView = listOf(
        Card("Checkout Controller", listOf("Online Store", "Order Service")),
        Card("Payment Client", listOf("Online Store", "Order Service")),
        Card("Web App", listOf("Online Store")),
        Card("Orders DB", listOf("Online Store")),
        Card("Payment Provider"),
    )
    private val componentLines = listOf(
        "Checkout Controller" to "Orders DB",
        "Payment Client" to "Payment Provider",
        "Checkout Controller" to "Payment Client",
        "Web App" to "Checkout Controller",
    )

    /** A rectangle by its edges; right and bottom are exclusive. */
    private data class Box(val left: Int, val top: Int, val right: Int, val bottom: Int) {
        fun overlaps(o: Box) = left < o.right && o.left < right && top < o.bottom && o.top < bottom
        fun touches(o: Box) = left <= o.right && o.left <= right && top <= o.bottom && o.top <= bottom
        fun contains(o: Box) = left <= o.left && top <= o.top && o.right <= right && o.bottom <= bottom
    }

    private fun cardBox(at: Point) = Box(at.x, at.y, at.x + CARD_WIDTH, at.y + CARD_HEIGHT)

    /** The frame [frame] as the app draws it: around its cards, with padding and a header. */
    private fun box(frame: String, cards: List<Card>, at: Map<String, Point>): Box {
        val inside = cards.filter { frame in it.frames }.map { cardBox(at.getValue(it.id)) }
        return Box(
            inside.minOf { it.left } - FRAME_PADDING,
            inside.minOf { it.top } - FRAME_PADDING - FRAME_HEADER,
            inside.maxOf { it.right } + FRAME_PADDING,
            inside.maxOf { it.bottom } + FRAME_PADDING,
        )
    }

    private fun assertNoOverlap(at: Map<String, Point>) {
        val boxes = at.entries.toList()
        for (i in boxes.indices) for (j in i + 1 until boxes.size) {
            assertFalse(
                cardBox(boxes[i].value).overlaps(cardBox(boxes[j].value)),
                "${boxes[i].key} overlaps ${boxes[j].key}: $at",
            )
        }
    }

    private fun assertNoOutsiderIn(frame: String, cards: List<Card>, at: Map<String, Point>) {
        val frameBox = box(frame, cards, at)
        cards.filter { frame !in it.frames }.forEach {
            assertFalse(frameBox.touches(cardBox(at.getValue(it.id))), "${it.id} touches the frame $frame: $at")
        }
    }

    @Test
    fun `no two cards overlap`() {
        val at = arranger.arrange(containerView, containerLines)
        assertEquals(containerView.map { it.id }.toSet(), at.keys)
        assertNoOverlap(at)
        assertTrue(at.values.all { it.x >= 0 && it.y >= 0 })
        assertEquals(0, at.values.minOf { it.x })
        assertEquals(0, at.values.minOf { it.y })
    }

    @Test
    fun `the same input gives the same arrangement`() {
        assertEquals(arranger.arrange(containerView, containerLines), Arranger().arrange(containerView, containerLines))
        assertEquals(arranger.arrange(componentView, componentLines), arranger.arrange(componentView, componentLines))
    }

    @Test
    fun `people end up above what they use`() {
        val at = arranger.arrange(containerView, containerLines)
        val ys = listOf("Shopper", "Web App", "Order Service", "Orders DB").map { at.getValue(it).y }
        assertEquals(ys.sorted().distinct(), ys, "y along the chain: $ys")
    }

    @Test
    fun `frame-mates stay together`() {
        val at = arranger.arrange(containerView, containerLines)
        assertNoOutsiderIn("Online Store", containerView, at)
    }

    @Test
    fun `frames nest and do not overlap`() {
        val at = arranger.arrange(componentView, componentLines)
        assertNoOverlap(at)
        val store = box("Online Store", componentView, at)
        val orderService = box("Order Service", componentView, at)
        assertTrue(store.contains(orderService), "Order Service $orderService outside Online Store $store")
        assertNoOutsiderIn("Order Service", componentView, at)
        assertNoOutsiderIn("Online Store", componentView, at)

        val twoSystems = componentView + listOf(Card("Admin UI", listOf("Back Office")), Card("Support Agent"))
        val lines = componentLines + listOf("Support Agent" to "Admin UI", "Admin UI" to "Checkout Controller")
        val both = arranger.arrange(twoSystems, lines)
        assertNoOverlap(both)
        assertFalse(box("Online Store", twoSystems, both).touches(box("Back Office", twoSystems, both)))
        assertNoOutsiderIn("Back Office", twoSystems, both)
        assertNoOutsiderIn("Online Store", twoSystems, both)
    }

    @Test
    fun `there is room for a label between a card and the card it points to`() {
        val at = arranger.arrange(containerView, containerLines)
        for ((source, target) in containerLines) {
            val from = at.getValue(source)
            val to = at.getValue(target)
            if (to.y <= from.y) continue
            val gap = to.y - (from.y + CARD_HEIGHT)
            assertTrue(gap >= LAYER_GAP, "$source to $target: $gap between them, $at")
        }
    }

    @Test
    fun `nothing to arrange`() {
        assertEquals(emptyMap<String, Point>(), arranger.arrange(emptyList(), emptyList()))
        assertEquals(mapOf("Shopper" to Point(0, 0)), arranger.arrange(listOf(Card("Shopper")), emptyList()))
    }

    @Test
    fun `a circle of relationships`() {
        val cards = listOf(Card("a"), Card("b"), Card("c"))
        val circle = assertTimeout(Duration.ofSeconds(5), ThrowingSupplier {
            arranger.arrange(cards, listOf("a" to "b", "b" to "c", "c" to "a"))
        })
        assertEquals(setOf("a", "b", "c"), circle.keys)
        assertNoOverlap(circle)
        val pair = assertTimeout(Duration.ofSeconds(5), ThrowingSupplier {
            arranger.arrange(cards.take(2), listOf("a" to "b", "b" to "a"))
        })
        assertEquals(setOf("a", "b"), pair.keys)
        assertNoOverlap(pair)
    }

    @Test
    fun `new cards leave the others where they are`() {
        val existing = arranger.arrange(containerView, containerLines).map { (id, at) ->
            Placed(containerView.first { it.id == id }, at)
        }
        val new = listOf(Card("Support Agent"), Card("Mail Service"))
        val at = arranger.place(new, existing)
        assertEquals(setOf("Support Agent", "Mail Service"), at.keys)
        assertNoOverlap(existing.associate { it.card.id to it.at } + at)
    }

    @Test
    fun `a new card joins its frame-mates`() {
        val existing = arranger.arrange(containerView, containerLines).map { (id, at) ->
            Placed(containerView.first { it.id == id }, at)
        }
        val newCard = Card("Search Index", listOf("Online Store"))
        val at = arranger.place(listOf(newCard), existing)
        val all = existing.associate { it.card.id to it.at } + at
        assertNoOverlap(all)
        assertNoOutsiderIn("Online Store", containerView + newCard, all)
    }

    @Test
    fun `a card moved into a frame by hand does not stop new cards`() {
        val existing = listOf(
            Placed(Card("Web App", listOf("Online Store")), Point(0, 0)),
            Placed(Card("Shopper"), Point(CARD_WIDTH + 10, 0)),
        )
        val new = listOf(Card("Orders DB", listOf("Online Store")), Card("Mail Service"))
        val at = assertTimeout(Duration.ofSeconds(5), ThrowingSupplier { arranger.place(new, existing) })
        assertEquals(setOf("Orders DB", "Mail Service"), at.keys)
        assertNoOverlap(existing.associate { it.card.id to it.at } + at)
    }
}
