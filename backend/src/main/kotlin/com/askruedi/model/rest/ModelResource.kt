package com.askruedi.model.rest

import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.model.domain.Element
import com.askruedi.model.domain.ElementFilter
import com.askruedi.model.domain.ElementService
import com.askruedi.model.domain.HealthReport
import com.askruedi.model.domain.HealthService
import com.askruedi.model.domain.Model
import com.askruedi.model.domain.ModelService
import jakarta.ws.rs.GET
import jakarta.ws.rs.Path
import jakarta.ws.rs.PathParam
import jakarta.ws.rs.QueryParam
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter

/** Elements of any kind, to read. Each kind is written through its own resource. */
@Path("/workspaces/{workspace}/model/elements")
internal class ElementsResource(private val service: ElementService) {

    @GET
    fun list(
        @PathParam("workspace") workspace: String,
        @Parameter(required = false) @QueryParam("page") page: Int?,
        @Parameter(required = false) @QueryParam("size") size: Int?,
        @Parameter(required = false) @QueryParam("sort") sort: String?,
        @Parameter(required = false) @QueryParam("q") q: String?,
        @Parameter(required = false) @QueryParam("ids") ids: String?,
        @Parameter(required = false) @QueryParam("kind") kind: String?,
        @Parameter(required = false) @QueryParam("external") external: String?,
        @Parameter(required = false) @QueryParam("parent") parent: String?,
        @Parameter(required = false) @QueryParam("group") group: String?,
        @Parameter(required = false) @QueryParam("environment") environment: String?,
        @Parameter(required = false) @QueryParam("instanceOf") instanceOf: String?,
    ): Page<Element> = service.list(
        workspace,
        ElementFilter(
            kindParam(kind), q, idsParam(ids), externalParam(external), textParam(parent), textParam(group),
            textParam(environment), textParam(instanceOf),
        ),
        PageRequest.of(page, size, sort, ElementService.SORTABLE, "name,asc"),
    )

    @GET
    @Path("{id}")
    fun get(@PathParam("workspace") workspace: String, @PathParam("id") id: String): Element = service.get(workspace, id)
}

/** The whole model of a workspace in one answer. The app loads a workspace with it. */
@Path("/workspaces/{workspace}/model")
internal class ModelResource(private val service: ModelService) {

    @GET
    fun read(@PathParam("workspace") workspace: String): Model = service.read(workspace)
}

/** The health check of a workspace: broken invariants and advice about the quality of its model and views. */
@Path("/workspaces/{workspace}/model/health")
internal class HealthResource(private val service: HealthService) {

    @GET
    fun check(@PathParam("workspace") workspace: String): HealthReport = service.check(workspace)
}
