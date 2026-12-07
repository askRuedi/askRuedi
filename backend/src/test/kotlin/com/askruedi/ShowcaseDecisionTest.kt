package com.askruedi

import com.askruedi.showcase.shouldCreateShowcase
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class ShowcaseDecisionTest {

    @Test
    fun `the showcase is made only when it is switched on and the database is new`() {
        assertTrue(shouldCreateShowcase(enabled = true, newDatabase = true))
        assertFalse(shouldCreateShowcase(enabled = true, newDatabase = false))
        assertFalse(shouldCreateShowcase(enabled = false, newDatabase = true))
        assertFalse(shouldCreateShowcase(enabled = false, newDatabase = false))
    }
}
