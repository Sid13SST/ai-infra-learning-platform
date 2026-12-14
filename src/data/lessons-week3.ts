import type { Lesson } from '../types';
import { SRC } from './curriculum';

export const week3Lessons: Lesson[] = [
  {
    topicId: 'b1-http',
    objectives: [
      'Read a raw HTTP request and response and name every part',
      'Classify a method as safe, idempotent and cacheable, and say why that matters for retries',
      'Choose a status code deliberately instead of defaulting to 200',
      'Design resource-oriented endpoints and say what REST does and does not constrain',
    ],
    sections: [
      {
        heading: 'A request and a response have a defined shape',
        paragraphs: [
          'Semantically, a request is a method, a request target, header fields and optional content. A response is a status code, header fields and optional content. RFC 9110 defines those parts and what each one means, and that meaning is the same in every version of HTTP.',
          'How the parts are written down depends on the version, and this is where most confusion starts. HTTP/1.1 serialises them as text: a start line of `method SP request-target SP HTTP-version` for a request, or `HTTP-version SP status-code SP [ reason-phrase ]` for a response, with field lines after it (RFC 9112). The reason phrase is optional even there. HTTP/2 and HTTP/3 carry the same information as binary frames, with pseudo-header fields such as `:method`, `:path`, `:scheme`, `:authority` and `:status`, and no reason phrase at all (RFC 9113).',
          '`Content-Type` describes the representation in the content, and `Accept` says what the client can read. A JSON API is a convention built on top of these, not a separate protocol: the same request could have carried form data or an image with a different `Content-Type`.',
        ],
        bullets: [
          '`Host` is required in HTTP/1.1 and selects the virtual host; in HTTP/2 and HTTP/3 the same value travels in the `:authority` pseudo-header.',
          '`Authorization` carries the credential; the scheme (`Bearer`, `Basic`) decides how it is read.',
          'A body on a `GET` has no defined meaning for caches and intermediaries, so do not rely on one.',
          'The protocol version is part of the start line in HTTP/1.1, and of the connection and frame layer in HTTP/2 and HTTP/3, not a field of the message semantics.',
        ],
      },
      {
        heading: 'Safe, idempotent, cacheable',
        paragraphs: [
          'MDN groups methods by three properties. Safe means the request does not change server state in a way the client asked for. Idempotent means sending the same request twice has the same effect as sending it once. Cacheable means a response may be reused for a later identical request.',
          '`GET` and `HEAD` are safe and idempotent. `PUT` and `DELETE` are idempotent but not safe: they change state, and repeating them lands in the same place. `POST` is neither, which is exactly why a retried `POST` can create two orders.',
        ],
        bullets: [
          'Retry-safe by protocol: `GET`, `HEAD`, `PUT`, `DELETE`, `OPTIONS`, `TRACE`.',
          'Not retry-safe without application help: `POST`, and `PATCH` unless you define it to be.',
          'Idempotency is about the effect on the server, not about the response body being identical.',
        ],
      },
      {
        heading: 'Pick the status class first, then the code',
        paragraphs: [
          'The first digit is the contract. 2xx means the request succeeded, 3xx means the client must go elsewhere or use a cached copy, 4xx means the client must change the request, 5xx means the server failed while the request was valid.',
          'Within 4xx the useful distinctions are: 400 malformed syntax, 401 no or bad credential, 403 authenticated but not allowed, 404 no such resource, 409 conflict with current state, 422 well-formed but semantically invalid, 429 rate limited. Within 5xx: 500 an unhandled bug, 502 a bad response from an upstream, 503 temporarily unavailable, 504 an upstream timeout.',
        ],
        bullets: [
          '`201 Created` belongs with a `Location` header pointing at the new resource.',
          '`204 No Content` means success with no body; do not send one.',
          '`304 Not Modified` is the cached-copy answer to a conditional request.',
          '`503` and `429` should carry `Retry-After` when you know a delay.',
        ],
      },
      {
        heading: 'What REST constrains, and what it does not',
        paragraphs: [
          'REST is an architectural style, not a protocol and not a section of RFC 9110. Its constraints are: resources identified by URLs, representations transferred between client and server, a uniform interface, stateless requests, and cacheable responses where possible.',
          'Statelessness is the constraint that bites hardest in backend work: every request carries what the server needs, so no handler may depend on a previous request having run on the same process. That is why sessions live in a cookie or a token, and why a load balancer can send the next request to a different instance.',
        ],
      },
      {
        heading: 'The headers that carry the contract',
        paragraphs: [
          'A handful of headers do most of the work in an API. `ETag` with `If-None-Match` turns a repeated read into a `304`. `Cache-Control` decides whether an intermediary may store the response. `Location` says where a created resource lives. `Retry-After` tells a client when to come back.',
          'Conditional writes use the same machinery: `If-Match` with an `ETag` makes an update fail with `412` when someone else changed the row first, which is optimistic concurrency without inventing a new protocol.',
        ],
      },
    ],
    examples: [
      {
        title: 'The same endpoint on the HTTP/1.1 wire',
        code: `POST /v1/orders HTTP/1.1
Host: api.example.com
Content-Type: application/json
Accept: application/json
Authorization: Bearer eyJhbGciOi...

{"sku": "kb-01", "quantity": 2}

HTTP/1.1 201 Created
Location: /v1/orders/8f14e45
Content-Type: application/json
Cache-Control: no-store

{"id": "8f14e45", "status": "pending"}`,
        note: 'HTTP/1.1 wire format: start line, field lines, content. HTTP/2 sends the same request as HEADERS and DATA frames with `:method`, `:path` and `:authority` pseudo-headers, and the response carries `:status` with no reason phrase.',
      },
      {
        title: 'Why a retried POST duplicates and a retried PUT does not',
        code: `# client times out, retries the same request
POST /v1/orders  {"sku": "kb-01", "quantity": 2}
POST /v1/orders  {"sku": "kb-01", "quantity": 2}
# two orders exist: POST is not idempotent

PUT /v1/orders/8f14e45  {"sku": "kb-01", "quantity": 2}
PUT /v1/orders/8f14e45  {"sku": "kb-01", "quantity": 2}
# one order, same final state: PUT is idempotent

# a POST that must be retryable needs help from the application:
POST /v1/orders
Idempotency-Key: 4d1f-9c2a
# the server stores the key with the result and replays it on a repeat`,
        note: 'The protocol guarantee only covers methods the protocol defines as idempotent. For POST the application has to supply the guarantee itself.',
      },
    ],
    useCases: [
      'Client retries after a timeout: the retry policy is decided by whether the method is idempotent, not by whether the call looked important.',
      'A create endpoint that must survive a double click or a network retry: `POST` plus an application idempotency key, or `PUT` against a client-generated id.',
      'A read endpoint under load: `ETag` plus `If-None-Match` turns repeat reads into `304` responses with no body.',
    ],
    mistakes: [
      {
        mistake: 'Returning `200 OK` with `{"error": "not found"}` in the body.',
        why: 'Every proxy, cache, retry policy and client library reads the status line, not your body. A 200 is treated as success everywhere except your own code.',
        fix: 'Return the status that describes the outcome, and keep the body for detail: `404` with `{"error": {"code": "order_not_found"}}`.',
      },
      {
        mistake: 'Using `GET` for a state change because it is easy to test in a browser.',
        why: '`GET` is safe, so caches and prefetchers are allowed to call it. A crawler or a link preview can then perform the mutation.',
        fix: 'Use `POST`, `PUT`, `PATCH` or `DELETE` for anything that changes state.',
      },
      {
        mistake: 'Retrying every failed request, including `POST`.',
        why: 'A timeout does not tell you whether the server applied the write. Retrying a `POST` can create a duplicate; retrying a `PUT` cannot.',
        fix: 'Retry idempotent methods freely with backoff; for `POST`, add an idempotency key or a uniqueness constraint the server enforces.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Using `curl -i`, call any public JSON endpoint three ways: a plain read, a conditional read with the `ETag` the first call returned, and a read with an `Accept` header the server does not support. For each, write down the status code, the headers that changed, and whether the method used was safe and idempotent.',
        solution: `curl -i https://api.github.com/repos/python/cpython
# note the ETag header, then:
curl -i -H 'If-None-Match: "..."' https://api.github.com/repos/python/cpython
# expect 304 with no body
curl -i -H 'Accept: application/xml' https://api.github.com/repos/python/cpython
# expect 4xx, not a 200 with an error field`,
        note: 'The exercise is the reading, not the command. Being able to say which header caused the 304 is the point.',
      },
      {
        kind: 'coding',
        prompt: 'Design the status codes for five operations on an `/invoices` resource: list invoices, create one, fetch a missing one, update one that someone else changed first, and a request that trips the rate limiter. Write the code and one line of justification for each.',
        solution: `GET  /invoices                      -> 200 OK
POST /invoices                      -> 201 Created + Location
GET  /invoices/does-not-exist       -> 404 Not Found
PUT  /invoices/42 (stale If-Match)  -> 412 Precondition Failed
POST /invoices (over the limit)     -> 429 Too Many Requests + Retry-After`,
        note: 'Each code answers a different question: did it work, did it create something, is it missing, is it stale, or is the client going too fast.',
      },
    ],
    interviewQuestions: [
      'Which HTTP methods are idempotent, and why does that matter for a client retry policy?',
      'A client times out after a `POST`. How do you make the retry safe?',
      'What is the difference between `401` and `403`, and between `400` and `422`?',
      'Where does the `Location` header belong, and what does it point at?',
      'What does statelessness mean for how you store a session?',
    ],
    sources: [SRC.mdnHttp, SRC.mdnMethods, SRC.mdnStatus, SRC.rfc9110, SRC.rfc9112, SRC.rfc9113],
  },
  {
    topicId: 'b2-fastapi',
    objectives: [
      'Trace a request from routing through validation to the serialised response',
      'Say when a path operation must be `async def` and when `def` is the correct choice',
      'Use request and response models as the contract',
      'Explain what a blocking call inside `async def` does to the whole server',
    ],
    sections: [
      {
        heading: 'The path of one request',
        paragraphs: [
          'FastAPI runs on Starlette, which is an ASGI application. A request arrives as an ASGI event, the router matches the path and method to a path operation, FastAPI extracts and validates each declared parameter, calls the function, then serialises the return value against `response_model` and sends it back.',
          'Validation is not a step you add: declaring `item_id: int` in the signature is what makes a non-integer path fail before your code runs.',
        ],
        bullets: [
          'Path, query and body parameters are all declared in the signature and all validated from the type.',
          'A Pydantic model in the signature reads the request body.',
          'The return value is validated against `response_model` when one is set.',
        ],
      },
      {
        heading: '`async def` and `def` are not the same job',
        paragraphs: [
          'FastAPI calls an `async def` path operation directly on the event loop. A plain `def` path operation is run in an external threadpool and awaited, so a blocking library call in a `def` handler does not freeze the loop. Dependencies follow the same rule.',
          'That makes `def` the safe default when the code calls a blocking library such as a synchronous database driver or `requests`. Inside `async def`, a blocking call stops the event loop for every concurrent request on that worker, so the whole process waits, not just one request.',
        ],
        bullets: [
          '`async def` with `await` on an async client: correct, and the highest concurrency.',
          '`def` with a blocking library: correct, at the cost of a thread per in-flight request.',
          '`async def` with a blocking library: the bug this topic exists to prevent.',
        ],
      },
      {
        heading: 'Request models are the input contract',
        paragraphs: [
          'A body model declares required fields, types and constraints once. A missing field or a wrong type produces a `422` with a structured list of what failed, before any of your logic runs.',
          'Keep the input model separate from the database model. The input says what a client may send; the row says what storage holds. Merging them lets a client set fields it should never control, such as an id or a status.',
        ],
      },
      {
        heading: '`response_model` is a contract, not a formality',
        paragraphs: [
          'Setting `response_model` filters the output to the declared fields, coerces types, and documents the shape in OpenAPI. A field that exists on the ORM object but is not in the response model is dropped, which is how a password hash stops leaking when a table grows a new column.',
          'The status code is part of the contract too. Declaring `status_code=201` on a create endpoint makes the generated docs and the actual response agree.',
        ],
      },
      {
        heading: 'What the generated schema is for',
        paragraphs: [
          'FastAPI derives an OpenAPI document from the types you already wrote: paths, parameters, request bodies, response models and status codes. That document is what `/docs` renders and what a typed client is generated from.',
          'Because it is derived, it can only be as accurate as the annotations. A handler that returns a dict without a `response_model` documents "any JSON", which is the same as documenting nothing.',
        ],
      },
    ],
    examples: [
      {
        title: 'One handler, annotated end to end',
        code: `from fastapi import FastAPI, HTTPException, status
from pydantic import BaseModel, Field

app = FastAPI()

class OrderIn(BaseModel):
    sku: str = Field(min_length=1, max_length=40)
    quantity: int = Field(gt=0, le=100)

class OrderOut(BaseModel):
    id: str
    sku: str
    quantity: int

@app.post("/v1/orders", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def create_order(order: OrderIn) -> OrderOut:
    # a plain def handler: the storage call here is blocking, so this is the
    # correct choice, and FastAPI runs it in a threadpool
    row = store.insert(order.sku, order.quantity)
    return OrderOut(id=row.id, sku=row.sku, quantity=row.quantity)`,
        note: 'The signature declares the input contract, `response_model` declares the output contract, and the status code is declared rather than implied.',
      },
      {
        title: 'The blocking call that stalls every request',
        code: `import time
from fastapi import FastAPI
app = FastAPI()

@app.get("/bad")
async def bad():
    time.sleep(2)          # blocks the event loop for every request
    return {"ok": True}

@app.get("/good-async")
async def good_async():
    await asyncio.sleep(2)  # yields the loop while waiting
    return {"ok": True}

@app.get("/good-def")
def good_def():
    time.sleep(2)           # runs in a threadpool, loop stays free
    return {"ok": True}`,
        note: 'Same two seconds of waiting, three different effects on concurrency. Only the first one serialises the server.',
      },
    ],
    useCases: [
      'A service with a synchronous database driver: every handler is `def`, and concurrency comes from the threadpool plus more workers.',
      'A service on an async driver: handlers are `async def` and every I/O call is awaited, which is where the concurrency gain comes from.',
      'An internal API that returns rows from a table that keeps gaining columns: `response_model` is what stops a new internal column from appearing in the public response.',
    ],
    mistakes: [
      {
        mistake: 'Calling `requests.get` or a blocking database driver inside `async def`.',
        why: 'The call blocks the event loop, so every other request on that worker waits behind it. Latency rises for all clients, not one.',
        fix: 'Use an async client inside `async def`, or declare the handler as plain `def` so FastAPI runs it in a threadpool.',
      },
      {
        mistake: 'Returning the ORM object directly with no `response_model`.',
        why: 'Whatever the table holds goes over the wire, including columns added later. The response shape changes without anyone deciding it should.',
        fix: 'Declare a response model with exactly the fields the client may see, and return that.',
      },
      {
        mistake: 'Accepting the database model as the request body.',
        why: 'The client can then set fields it must not control, such as an id, a status or a price.',
        fix: 'Keep an input model for what the client may send and map it onto the row inside the handler.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write a FastAPI app with one `POST /items` endpoint that takes a Pydantic body with `name` (1-50 characters) and `price` (greater than zero), returns `201` with an `ItemOut` model, and never exposes the internal `cost_basis` field. Then call it with `curl` twice: once valid, once with `price: -1`, and record both status codes and bodies.',
        solution: `class ItemIn(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    price: Decimal = Field(gt=0)

class ItemOut(BaseModel):
    id: str
    name: str
    price: Decimal

@app.post("/items", response_model=ItemOut, status_code=201)
def create(item: ItemIn) -> ItemOut:
    row = store.insert(name=item.name, price=item.price, cost_basis="internal")
    return ItemOut(id=row.id, name=row.name, price=row.price)

# curl -i -X POST localhost:8000/items -H 'content-type: application/json' \\
#   -d '{"name":"pen","price":10}'      -> 201, no cost_basis in the body
# curl -i -X POST localhost:8000/items -H 'content-type: application/json' \\
#   -d '{"name":"pen","price":-1}'      -> 422 with a detail list`,
        note: 'The 422 comes from the annotation, not from a check you wrote. That is the difference the topic is about.',
      },
      {
        kind: 'debugging',
        prompt: 'A service handles 50 concurrent requests fine, then someone adds one `async def` endpoint that calls a synchronous SDK taking 800 ms. Under load, every endpoint slows to about 800 ms per request. Explain what happened and give two fixes.',
        solution: `# the new endpoint runs on the event loop and blocks it for 800 ms per call
# every other request on that worker queues behind it

# fix 1: declare the handler as def, so FastAPI runs it in the threadpool
@app.get("/sdk")
def sdk_call():
    return client.fetch()

# fix 2: keep async def and move the blocking call off the loop
@app.get("/sdk-async")
async def sdk_call_async():
    return await run_in_threadpool(client.fetch)`,
        note: 'Both fixes restore concurrency; only the second keeps the handler async, which matters if it also awaits other I/O.',
      },
    ],
    interviewQuestions: [
      'What happens when a plain `def` path operation is used in FastAPI?',
      'Why does a blocking call inside `async def` hurt every client and not just one?',
      'What does `response_model` do beyond documentation?',
      'Where does FastAPI turn a bad request body into a `422`, and what produces the error detail?',
      'How do you keep an internal column out of a public response?',
    ],
    sources: [SRC.fastapiFirstSteps, SRC.fastapiAsync, SRC.fastapiResponseModel, SRC.pydanticModels],
  },
  {
    topicId: 'b3-middleware',
    objectives: [
      'Add cross-cutting behaviour with middleware and know its execution order',
      'Use dependencies for per-route setup and cleanup, including `yield` dependencies',
      'Split transport validation from domain rules',
      'Choose between middleware and a dependency for a given concern',
    ],
    sections: [
      {
        heading: 'Dependencies are functions the framework calls for you',
        paragraphs: [
          'A dependency is a function declared as a parameter with `Depends`. FastAPI resolves it before the path operation runs and passes the result in. Dependencies can depend on other dependencies, so a shared "current user" dependency can itself use a "decode token" dependency.',
          'The value of the pattern is that the same setup is written once and applied where it is needed, and that the setup is visible in the signature rather than hidden in a decorator.',
        ],
      },
      {
        heading: '`yield` dependencies own cleanup',
        paragraphs: [
          'A dependency that yields gives its value to the request and runs the code after the `yield` when the request is finished. That is where a database session is closed or a transaction is committed or rolled back.',
          'The ordering detail matters: the exit code of a `yield` dependency runs after the response has passed back out through the middleware, which is documented on the middleware page. A middleware therefore cannot assume a session dependency has already been torn down.',
        ],
        bullets: [
          'Use `yield` for anything that must be released: sessions, file handles, locks.',
          'Do not swallow exceptions after the `yield`; let them propagate so the failure is visible.',
        ],
      },
      {
        heading: 'Middleware wraps every request',
        paragraphs: [
          'Middleware is a function that receives the request and a callable for the next layer, and returns a response. It runs for every request that reaches the app, which makes it right for request ids, timing, CORS and access logs.',
          'With several middleware, the order is set by how they are added, and the documented behaviour is a stack: the last one added is the outermost, so it sees the request first and the response last.',
        ],
      },
      {
        heading: 'Two layers of validation',
        paragraphs: [
          'Transport validation asks whether the request is well formed: is `quantity` an integer, is `email` a plausible address, is the field present. Pydantic models and the `Query`/`Path` constraints do this, and a failure is a `422` before your code runs.',
          'Domain validation asks whether the request makes sense for the business: is the item in stock, is the account allowed to spend this much, is the transition legal. That belongs in the service layer, because it needs state the request does not carry.',
        ],
      },
      {
        heading: 'Choosing between them',
        paragraphs: [
          'Middleware is for concerns that apply to every request and do not need to know which route matched. A dependency is for concerns that apply to some routes and need the route, the user or a resource.',
          'The failure mode to avoid is doing real work in middleware: a database session created there is shared by code that did not ask for it, and an exception raised there is harder to attribute than one raised in the handler.',
        ],
      },
    ],
    examples: [
      {
        title: 'A request id in middleware, a session in a dependency',
        code: `import uuid
from fastapi import Depends, FastAPI, Request

app = FastAPI()

@app.middleware("http")
async def request_id(request: Request, call_next):
    rid = request.headers.get("x-request-id", str(uuid.uuid4()))
    request.state.request_id = rid
    response = await call_next(request)
    response.headers["x-request-id"] = rid
    return response

def get_session():
    session = SessionLocal()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()

@app.get("/v1/orders/{order_id}")
def read_order(order_id: str, session=Depends(get_session), request: Request = None):
    return load_order(session, order_id)`,
        note: 'The id applies to every request, so it is middleware. The session is needed by some routes and must be released, so it is a yield dependency.',
      },
      {
        title: 'Transport versus domain validation',
        code: `class TransferIn(BaseModel):
    to_account: str = Field(min_length=6, max_length=34)
    amount: Decimal = Field(gt=0, le=100000)   # transport: shape and bounds

@app.post("/transfers")
def transfer(body: TransferIn, session=Depends(get_session)):
    account = load_account(session, body.to_account)
    if account is None:
        raise HTTPException(404, "account not found")
    if account.balance < body.amount:          # domain: needs state
        raise HTTPException(409, "insufficient funds")
    return apply_transfer(session, account, body.amount)`,
        note: 'The field constraints are answerable from the request alone. The balance check needs the database, so it cannot be a Pydantic validator.',
      },
    ],
    useCases: [
      'Every response needs a correlation id: middleware, because it applies to all routes and needs no route knowledge.',
      'Only some routes need a database session: a `yield` dependency, so the session is opened and closed around those routes.',
      'Only some routes need an authenticated user with a role check: a dependency, because the rule differs per route.',
    ],
    mistakes: [
      {
        mistake: 'Opening a database session in middleware.',
        why: 'It applies to health checks and static routes that do not need it, and it hides the session from the signature, so nobody can see which handler uses it.',
        fix: 'Use a `yield` dependency on the routes that need the session.',
      },
      {
        mistake: 'Putting business rules in a Pydantic validator.',
        why: 'Validators run during parsing, before the handler, with no access to the database or the current user. A rule that needs state cannot be expressed there.',
        fix: 'Keep validators for shape and bounds; check business rules in the service layer and return `409` or `422` deliberately.',
      },
      {
        mistake: 'Catching exceptions inside middleware to "return a clean error".',
        why: 'It hides the failure from the handler and from the exception handlers that were written for it, so logs lose the traceback and the client gets a code that does not match the cause.',
        fix: 'Let exceptions reach the exception handlers; use middleware only for observation and headers.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Add middleware that records the duration of every request and logs it with the request id and the matched path. Then add a `yield` dependency that provides a session and rolls back on any exception. Prove the rollback works with a handler that raises after writing a row.',
        solution: `import time, logging
log = logging.getLogger("app.access")

@app.middleware("http")
async def timing(request: Request, call_next):
    started = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - started) * 1000
    log.info("request", extra={"rid": getattr(request.state, "request_id", "-"),
                               "path": request.url.path, "ms": round(elapsed_ms, 1)})
    return response

def get_session():
    session = SessionLocal()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()

# proof: a handler that inserts a row and then raises must leave no row behind`,
        note: 'The rollback lives in the dependency, not in the handler, so it applies to every route that uses it.',
      },
      {
        kind: 'debugging',
        prompt: 'A team adds two middleware: one for authentication and one for logging. Logs start showing requests as authenticated even when the credential is rejected, and some 401 responses have no log line at all. What is wrong and how do you fix it?',
        solution: `# the logging middleware was added last, so it is the outermost layer
# it sees the request before auth runs and the response after auth has already
# short-circuited; a rejected request never reaches the handler or the inner log

# fix: decide the order deliberately. Add the logging middleware first so it is
# inner and wraps the handler, or move the auth check into a dependency so the
# decision is per-route and the log records the outcome explicitly.`,
        note: 'Order is the whole answer: middleware stacks, so "added last" means "sees everything first and last".',
      },
    ],
    interviewQuestions: [
      'What is the difference between middleware and a dependency in FastAPI?',
      'When does the code after `yield` in a dependency run, relative to middleware?',
      'Why can a business rule not live in a Pydantic validator?',
      'How is middleware order decided, and what breaks when you get it wrong?',
      'Where do you put a database session, and why not in middleware?',
    ],
    sources: [SRC.fastapiDeps, SRC.fastapiMiddleware, SRC.fastapiQuery, SRC.pydanticValidators],
  },
  {
    topicId: 'b4-errors',
    objectives: [
      'Raise and handle HTTP errors deliberately instead of returning error bodies',
      'Register exception handlers for domain errors and for validation failures',
      'Log a failure with the context needed to find it again',
      'Keep internal detail out of a 5xx response',
    ],
    sections: [
      {
        heading: '`HTTPException` is the deliberate error',
        paragraphs: [
          'Raising `HTTPException` with a status code and a detail stops the handler and produces that response. It is the right tool when the handler knows what went wrong and which status describes it.',
          'The `detail` is client-facing. It should say what the client can act on, and never include a stack trace, a SQL fragment or an internal identifier the client cannot use.',
        ],
      },
      {
        heading: 'Domain errors get their own classes',
        paragraphs: [
          'A domain error is a fact about the business, not about HTTP: insufficient funds, a duplicate email, an illegal state transition. Raising a plain exception class and registering `@app.exception_handler` for it keeps the status mapping in one place instead of scattered through handlers.',
          'That also lets the same error map to different responses in different contexts, and lets tests assert on the domain error rather than on a status code buried in a handler.',
        ],
        bullets: [
          'Handler returns a `JSONResponse` with the status and the envelope you chose.',
          'One handler per error class; subclasses inherit unless you register them too.',
          'Validation failures arrive as `RequestValidationError`, which you can override for a stable shape.',
        ],
      },
      {
        heading: 'A stable error envelope',
        paragraphs: [
          'Clients need one shape to parse. A workable envelope carries a machine code, a human message, and optional field details. The status code carries the class; the code carries the specific reason.',
          'Overriding the `RequestValidationError` handler is what makes validation failures match the rest of your errors, instead of keeping FastAPI\'s default `detail` list for some routes and your envelope for others.',
        ],
      },
      {
        heading: 'Logging a failure you can find again',
        paragraphs: [
          'A useful log line answers: what happened, to which request, for which user, with which input, and where. `logging` gives you levels and loggers; the request id from middleware gives you the join key across services.',
          'Log the exception with `logger.exception` inside an exception handler so the traceback is recorded once, at the boundary. Logging at every layer records the same failure several times and makes the real cause harder to find.',
        ],
        bullets: [
          '`logger.exception` records the traceback; `logger.error` does not.',
          'Put variable context in `extra`, not in the message string, so it stays queryable.',
          'Never log credentials, tokens or full request bodies with personal data.',
        ],
      },
      {
        heading: 'The 500 you never want to send',
        paragraphs: [
          'An unhandled exception is a bug, and the response for it should be a `500` with a correlation id and nothing else. The traceback belongs in the log, not on the wire.',
          'A registered handler for `Exception` is the last line of defence: it logs with the request id, returns the generic envelope, and keeps the process alive. Without one, the framework returns its own error page, which may differ between environments.',
        ],
      },
    ],
    examples: [
      {
        title: 'A domain error and its handler',
        code: `class InsufficientFunds(Exception):
    def __init__(self, account: str, short_by: Decimal):
        self.account = account
        self.short_by = short_by

@app.exception_handler(InsufficientFunds)
async def insufficient_funds_handler(request: Request, exc: InsufficientFunds):
    return JSONResponse(
        status_code=409,
        content={"error": {"code": "insufficient_funds",
                           "message": "the account does not have enough balance",
                           "details": {"short_by": str(exc.short_by)}}},
    )

@app.post("/transfers")
def transfer(body: TransferIn, session=Depends(get_session)):
    account = load_account(session, body.to_account)
    if account.balance < body.amount:
        raise InsufficientFunds(body.to_account, body.amount - account.balance)
    return apply_transfer(session, account, body.amount)`,
        note: 'The handler owns the status mapping; the service raises a fact. Adding a second caller of the same rule does not duplicate the mapping.',
      },
      {
        title: 'One envelope for validation and for bugs',
        code: `from fastapi.exceptions import RequestValidationError

@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=422, content={
        "error": {"code": "invalid_request", "message": "the request did not validate",
                  "details": exc.errors()}})

@app.exception_handler(Exception)
async def unhandled_handler(request: Request, exc: Exception):
    rid = getattr(request.state, "request_id", "-")
    logger.exception("unhandled error rid=%s path=%s", rid, request.url.path)
    return JSONResponse(status_code=500, content={
        "error": {"code": "internal_error", "message": "the request failed", "request_id": rid}})`,
        note: 'Every failure now has the same three fields, and the only place a traceback appears is the log.',
      },
    ],
    useCases: [
      'A payment endpoint where "insufficient funds" must be a `409` with a machine code the client can branch on, not a string to match.',
      'An API with several clients: one error envelope means one parser on the client side.',
      'Incident response: the request id in the 500 body is what lets support find the exact log line.',
    ],
    mistakes: [
      {
        mistake: 'Returning `{"error": ...}` with status 200.',
        why: 'The status line is the contract for every proxy, retry policy and client library; a 200 is a success everywhere except your own code.',
        fix: 'Raise `HTTPException` or register a handler that returns the right status.',
      },
      {
        mistake: 'Putting the exception text into the response of a 500.',
        why: 'It leaks internal structure, file paths and sometimes data, and it changes between environments, so clients start depending on it.',
        fix: 'Return a generic message with a request id, and log the traceback with that id.',
      },
      {
        mistake: 'Logging the same exception in the service, the handler and the middleware.',
        why: 'Three copies of one failure make the log noisy and hide which layer actually caught it.',
        fix: 'Log once at the boundary that produces the response, with the context that identifies the request.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Add three error classes to a service (`NotFound`, `Conflict`, `RateLimited`), register handlers that map them to `404`, `409` and `429` with a shared envelope, and add a test that asserts the status, the `error.code` and the absence of any traceback in the body.',
        solution: `class AppError(Exception):
    status = 500
    code = "internal_error"
    def __init__(self, message: str):
        self.message = message

class NotFound(AppError):
    status, code = 404, "not_found"
class Conflict(AppError):
    status, code = 409, "conflict"
class RateLimited(AppError):
    status, code = 429, "rate_limited"

@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError):
    return JSONResponse(status_code=exc.status,
                        content={"error": {"code": exc.code, "message": exc.message}})

def test_not_found(client):
    r = client.get("/v1/orders/nope")
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "not_found"
    assert "Traceback" not in r.text`,
        note: 'One base class with a status and a code keeps the mapping in one table and makes the test short.',
      },
      {
        kind: 'debugging',
        prompt: 'Support reports a customer seeing "internal server error" with no way to trace it, and the logs show only `ERROR root: something failed`. Name three concrete changes that would make the next incident findable in under a minute.',
        solution: `# 1. log at the boundary with the request id: logger.exception("unhandled rid=%s path=%s", rid, path)
# 2. return the request id to the client in the 500 body, so support can quote it
# 3. use a named logger per module and put variable context in extra={} so it is queryable
# (and make sure the level is not swallowing INFO access lines)`,
        note: 'The client needs one identifier, the log needs the same identifier, and the traceback needs to be recorded exactly once.',
      },
    ],
    interviewQuestions: [
      'When do you raise `HTTPException` and when do you register an exception handler?',
      'Why is a 200 with an error body a bug?',
      'What does `logger.exception` record that `logger.error` does not?',
      'How do you keep a 500 response from leaking internals while still being debuggable?',
      'How do you make validation errors and domain errors share one envelope?',
    ],
    sources: [SRC.fastapiErrors, SRC.pyLogging, SRC.fastapiFirstSteps],
  },
  {
    topicId: 'b5-apidesign',
    objectives: [
      'Choose pagination that stays correct while rows are inserted',
      'Version an API without breaking existing clients',
      'Make a create endpoint safe to retry',
      'Use status codes and headers to describe retry and conflict behaviour',
    ],
    sections: [
      {
        heading: 'Pagination: offset is easy, cursor is stable',
        paragraphs: [
          '`LIMIT` and `OFFSET` are simple and fine for a stable dataset. They break when rows are inserted or deleted between pages: a new row at the top shifts everything down, so page two repeats a row that page one already showed, or skips one.',
          'Cursor pagination keys on the last row seen, for example `WHERE (created_at, id) < (:last_created_at, :last_id) ORDER BY created_at DESC, id DESC LIMIT :n`. The next page is stable because it does not depend on how many rows precede it.',
        ],
        bullets: [
          'Offset cost grows with the page number: the database still walks the skipped rows.',
          'A cursor must be unique and ordered; a timestamp alone repeats when two rows share it.',
          'Return the next cursor in the body or in a `Link` header, never make the client construct it.',
        ],
      },
      {
        heading: 'Versioning: change additively where you can',
        paragraphs: [
          'A version in the path (`/v1/orders`) is the most visible option and the easiest to route and cache. A version in a header keeps URLs stable but is harder to see in logs and harder for a browser to try.',
          'Most changes do not need a new version. Adding an optional field, adding an endpoint or adding an enum value a client ignores is additive. Removing a field, tightening validation, or changing the meaning of an existing field is breaking, and either needs a new version or a deprecation window with both shapes served.',
        ],
      },
      {
        heading: 'Idempotent writes are an application problem for POST',
        paragraphs: [
          '`PUT` is idempotent by the protocol: the client names the resource and the state, so a repeat lands in the same place. `POST` is not, and a create endpoint behind a retrying client will duplicate unless the server prevents it.',
          'Two workable patterns: let the client generate the id and `PUT` it, or accept an idempotency key header, store the key with the response, and replay the stored response when the same key arrives again. The second is an application convention, not something the HTTP specification gives you.',
        ],
        bullets: [
          'A unique constraint on the natural key turns a duplicate into a `409`, which is honest even without a key store.',
          'Store the key with the response body and status so the replay is identical.',
          'Expire keys after a window you can state, for example 24 hours.',
        ],
      },
      {
        heading: 'Telling the client what to do next',
        paragraphs: [
          'The status code plus a header is often the whole retry policy. `429` or `503` with `Retry-After` says come back later; `409` says the state changed and the client must re-read; `412` says the precondition failed, which is optimistic concurrency.',
          'A conflict is not an error in the client\'s request: it is the server refusing to apply a change that no longer makes sense. Returning `400` for it hides that distinction and pushes the client to retry something that will keep failing.',
        ],
      },
      {
        heading: 'Contracts that survive their first client',
        paragraphs: [
          'The parts a client depends on are: the URL shapes, the status codes, the field names and types, and the error envelope. Everything else is yours to change.',
          'Write those down and treat them as the API. A changelog entry that says "response now includes `updated_at`" is additive; one that says "`status` now returns an enum instead of a string" is breaking and needs a version.',
        ],
      },
    ],
    examples: [
      {
        title: 'Cursor pagination that stays correct under inserts',
        code: `-- page 1
SELECT id, created_at, total
FROM orders
ORDER BY created_at DESC, id DESC
LIMIT 20;

-- page 2: the last row of page 1 is (2026-12-14T10:02:11Z, 8f14e45)
SELECT id, created_at, total
FROM orders
WHERE (created_at, id) < ('2026-12-14T10:02:11Z', '8f14e45')
ORDER BY created_at DESC, id DESC
LIMIT 20;`,
        note: 'A row inserted above the cursor does not shift the page, because the page is defined by the last row seen rather than by a count.',
      },
      {
        title: 'A create endpoint that survives a retry',
        code: `POST /v1/orders
Idempotency-Key: 4d1f-9c2a-77b1

# server: look up the key
#   hit  -> replay the stored status and body, add Idempotency-Replayed: true
#   miss -> run the handler, store (key, status, body, expires_at), return it

-- the row that makes the guarantee durable
CREATE TABLE idempotency_keys (
  key         text PRIMARY KEY,
  request_hash text NOT NULL,
  status      int  NOT NULL,
  body        jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL
);`,
        note: 'Same key, same response. A different request body with the same key must be rejected, which is what `request_hash` is for.',
      },
    ],
    useCases: [
      'A feed that gets new rows constantly: cursor pagination, because offset pagination repeats and skips items.',
      'A mobile client on a flaky network that retries a payment: idempotency key, so one tap creates one order.',
      'An API with several client versions in the field: additive changes plus a deprecation window instead of an immediate breaking release.',
    ],
    mistakes: [
      {
        mistake: 'Offset pagination on a table that is written to between pages.',
        why: 'An insert shifts every later row, so the client sees duplicates or misses rows and cannot tell.',
        fix: 'Paginate on a unique ordered cursor such as `(created_at, id)`.',
      },
      {
        mistake: 'Returning `200` for a duplicate create.',
        why: 'The client cannot tell whether it created a resource or hit an existing one, and the retry logic has nothing to branch on.',
        fix: 'Return `409` with the existing id, or replay the original `201` when an idempotency key matches.',
      },
      {
        mistake: 'Shipping a breaking field change under the same version.',
        why: 'Every deployed client parses the old shape and breaks at once, which is an outage you caused with a deploy that looked additive.',
        fix: 'Add the new field, keep the old one for a deprecation window, and version the removal.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write the two SQL queries for cursor pagination over `orders` ordered by `created_at DESC, id DESC`, then explain in three lines why the second query cannot repeat or skip a row when an insert lands at the top between the two calls.',
        solution: `-- page 1
SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 20;
-- page 2, with the last row of page 1 as the cursor
SELECT * FROM orders
WHERE (created_at, id) < (:last_created_at, :last_id)
ORDER BY created_at DESC, id DESC LIMIT 20;

-- The second query filters by value, not by position. A new row above the
-- cursor is simply not in the range, so the page boundary does not move.`,
        note: 'The composite cursor matters: with `created_at` alone, two rows in the same second make the boundary ambiguous.',
      },
      {
        kind: 'coding',
        prompt: 'Design the error and status behaviour for a `POST /v1/payments` that must be safe to retry: what the client sends, what the server stores, and what it returns for a first call, an identical retry, a retry with a different body under the same key, and a duplicate payment detected by a unique constraint.',
        solution: `client sends: Idempotency-Key: <uuid>
server stores: key, request_hash, status, body, expires_at

first call                 -> 201 with the payment
identical retry            -> same 201 and same body, Idempotency-Replayed: true
same key, different body   -> 422 idempotency_key_reuse
unique constraint violated -> 409 with the existing payment id`,
        note: 'Four cases, four answers. The one that is usually forgotten is the same key with a different body.',
      },
    ],
    interviewQuestions: [
      'Why does offset pagination repeat rows when the table is being written to?',
      'How do you make a `POST` safe to retry without changing the method?',
      'What is the difference between `409` and `412`?',
      'Which changes need a new API version and which do not?',
      'What goes in `Retry-After`, and which status codes should carry it?',
    ],
    sources: [SRC.rfc9110, SRC.mdnMethods, SRC.mdnStatus],
  },
];
