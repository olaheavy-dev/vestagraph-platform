"""Errors as RFC 9457 problem details (application/problem+json).

FastAPI has no built-in support, so these handlers replace its default error bodies. Raise
Problem for expected failures; unexpected exceptions become a 500 that hides the details
from the client and logs them with the request id.
"""

from __future__ import annotations

from collections.abc import Mapping
from http import HTTPStatus
from typing import Any

import structlog
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from vestagraph_api.log import REQUEST_ID_HEADER

MEDIA_TYPE = "application/problem+json"
log = structlog.get_logger()


class ProblemDetails(BaseModel):
    """The body of every error response (RFC 9457), as problem_response builds it. For the
    OpenAPI description only."""

    type: str
    title: str
    status: int
    detail: str | None = None


class ErrorItem(BaseModel):
    loc: list[str | int]
    msg: str
    type: str


class ValidationProblem(ProblemDetails):
    """A 422: where and why, never the submitted values."""

    errors: list[ErrorItem]


def problem_schema(model: type[BaseModel]) -> dict[str, Any]:
    """The model's JSON Schema with its references inlined, so a route's ``responses`` entry
    is self-contained."""
    schema = model.model_json_schema(mode="serialization")
    defs: dict[str, Any] = schema.pop("$defs", {})

    def inline(node: Any) -> Any:
        if isinstance(node, list):
            return [inline(item) for item in node]
        if not isinstance(node, dict):
            return node
        if "$ref" in node:
            return inline(defs[str(node["$ref"]).rsplit("/", 1)[1]])
        return {k: inline(v) for k, v in node.items()}

    inlined: dict[str, Any] = inline(schema)
    return inlined


# Members RFC 9457 defines; an extension may not reuse their names.
RESERVED = frozenset({"type", "title", "status", "detail", "instance"})
# `instance` is never sent: it would echo the request path, which can hold a typed value (0014).


class Problem(Exception):  # noqa: N818 - the template's name, kept so the founder's other projects read the same
    """An expected failure the client should see, e.g. Problem(503, title="Not available yet").
    `headers` go on the response (Retry-After on a 503 or 429, say)."""

    def __init__(
        self,
        status: int,
        *,
        detail: str | None = None,
        type_: str = "about:blank",
        title: str | None = None,
        headers: Mapping[str, str] | None = None,
        **extensions: Any,
    ) -> None:
        if clash := RESERVED & extensions.keys():
            raise ValueError(f"problem extensions can't be named {sorted(clash)}")
        super().__init__(detail or title or HTTPStatus(status).phrase)
        self.status = status
        self.detail = detail
        self.type = type_
        self.title = title
        self.headers = dict(headers or {})
        self.extensions = extensions


POSTCODE_LOOKUP_UNAVAILABLE = "https://vestagraph.com/problems/postcode-lookup-unavailable"


def postcode_lookup_unavailable() -> Problem:
    """A 503 for a lookup that could not reach its database (AREA-28). It never carries the
    postcode, the database's message or a cause (0014, 0046)."""
    return Problem(
        503,
        type_=POSTCODE_LOOKUP_UNAVAILABLE,
        title="Postcode lookup unavailable",
    )


def problem_response(
    status: int,
    *,
    detail: str | None = None,
    type_: str = "about:blank",
    title: str | None = None,
    headers: Mapping[str, str] | None = None,
    **extensions: Any,
) -> JSONResponse:
    body: dict[str, Any] = {
        "type": type_,
        # With the default type the title must be the status phrase (RFC 9457 section 4.2.1).
        "title": title if title and type_ != "about:blank" else HTTPStatus(status).phrase,
        "status": status,
    }
    if detail:
        body["detail"] = detail
    body.update({k: v for k, v in extensions.items() if k not in RESERVED})
    return JSONResponse(body, status_code=status, media_type=MEDIA_TYPE, headers=headers)


async def _problem(request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, Problem)  # noqa: S101 - registered for Problem only
    return problem_response(
        exc.status,
        detail=exc.detail,
        type_=exc.type,
        title=exc.title,
        headers=exc.headers,
        **exc.extensions,
    )


async def _http_error(request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, StarletteHTTPException)  # noqa: S101
    # RFC 9457's detail is a string: a structured HTTPException detail travels as "errors".
    shown: Any = exc.detail if exc.status_code < 500 else None
    extra: dict[str, Any] = {}
    if shown is not None and not isinstance(shown, str):
        shown, extra = None, {"errors": shown}
    return problem_response(
        exc.status_code,
        detail=shown,
        headers=exc.headers,
        **extra,
    )


async def _validation_error(request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)  # noqa: S101
    # Echo where and why, never the submitted values: they may hold personal data.
    errors = [{"loc": list(e["loc"]), "msg": e["msg"], "type": e["type"]} for e in exc.errors()]
    return problem_response(422, detail="The request is not valid.", errors=errors)


async def _unexpected(request: Request, exc: Exception) -> JSONResponse:
    # Called from inside an `except`, so the traceback logged is the original one.
    # The route template, never the raw path or query string (decision 0014).
    route = request.scope.get("route")
    log.exception("unhandled_error", route=getattr(route, "path", None))
    response = problem_response(500)
    request_id = getattr(request.state, "request_id", None)
    if request_id:
        response.headers[REQUEST_ID_HEADER] = request_id
    return response


class UnhandledErrors:
    """Turns an unexpected exception into the bare 500 problem response inside the app's own
    middleware. Starlette runs its catch-all handler outermost, outside CORS and the security
    headers, so a 500 from there reaches a browser as a CORS error with no request id; caught
    here, it passes back out through them. The registered handler stays as a last resort."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        started = False

        async def watched(message: Message) -> None:
            nonlocal started
            started = started or message["type"] == "http.response.start"
            await send(message)

        try:
            await self.app(scope, receive, watched)
        except Exception:
            if started:  # too late to answer: let the server log it and drop the connection
                raise
            request = Request(scope)
            response = await _unexpected(request, Exception())
            await response(scope, receive, send)


def install_problem_handlers(app: FastAPI) -> None:
    app.add_exception_handler(Problem, _problem)
    app.add_exception_handler(StarletteHTTPException, _http_error)
    app.add_exception_handler(RequestValidationError, _validation_error)
    app.add_exception_handler(Exception, _unexpected)
