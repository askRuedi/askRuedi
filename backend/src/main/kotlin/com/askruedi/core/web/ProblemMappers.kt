package com.askruedi.core.web

import jakarta.ws.rs.WebApplicationException
import jakarta.ws.rs.core.Response
import kotlinx.serialization.MissingFieldException
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import org.jboss.resteasy.reactive.server.ServerExceptionMapper

val RuediJson = Json { encodeDefaults = true; explicitNulls = true }

internal class ProblemMappers {

    @ServerExceptionMapper
    fun ruedi(e: RuediException): Response = e.toResponse()

    @OptIn(kotlinx.serialization.ExperimentalSerializationApi::class)
    @ServerExceptionMapper
    fun serialization(e: SerializationException): Response = when (e) {
        is MissingFieldException ->
            RuediException.invalid(e.missingFields.map { FieldError(it, "is required") }).toResponse()
        else -> RuediException(400, RuediException.VALIDATION_FAILED, readable(e)).toResponse()
    }

    @ServerExceptionMapper
    fun web(e: WebApplicationException): Response {
        val cause = generateSequence(e.cause) { it.cause }.firstOrNull { it is SerializationException }
        if (cause is SerializationException) return serialization(cause)
        val status = e.response.status
        val code = if (status == 404) RuediException.NOT_FOUND else RuediException.VALIDATION_FAILED
        return RuediException(status, code, e.message ?: "Request failed").toResponse()
    }

    /** kotlinx messages carry a long hint about `ignoreUnknownKeys`; callers only need the first line. */
    private fun readable(e: SerializationException): String =
        (e.message ?: "The request body could not be read").lineSequence().first()
}

fun RuediException.toResponse(): Response =
    Response.status(status)
        .type("application/problem+json")
        .entity(RuediJson.encodeToString(Problem.serializer(), toProblem()))
        .build()
