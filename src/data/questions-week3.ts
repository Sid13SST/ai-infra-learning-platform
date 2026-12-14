import type { Question } from '../types';
import { SRC } from './curriculum';

const HT = [SRC.mdnMethods.url, SRC.mdnStatus.url];
const FA = [SRC.fastapiAsync.url, SRC.fastapiFirstSteps.url];
const MW = [SRC.fastapiMiddleware.url, SRC.fastapiDeps.url];
const ER = [SRC.fastapiErrors.url, SRC.pyLogging.url];
const API = [SRC.rfc9110.url, SRC.mdnStatus.url];

export const week3Questions: Question[] = [
  // ---- b1-http ----
  {
    id: 'q-b1-1', topicId: 'b1-http', kind: 'mcq', difficulty: 2,
    prompt: 'Which set of methods is idempotent, so a client may retry them after a timeout without risking a duplicate effect?',
    choices: [
      { id: 'a', text: 'GET, PUT, DELETE' },
      { id: 'b', text: 'GET, POST, PUT' },
      { id: 'c', text: 'POST, PATCH, DELETE' },
      { id: 'd', text: 'POST and PATCH only' },
    ],
    correct: ['a'],
    explanation: 'GET, HEAD, PUT, DELETE and OPTIONS are idempotent: repeating the same request leaves the server in the same state. POST and PATCH are not, which is why a retried POST can create a second resource.',
    misconception: 'Treating "safe" and "idempotent" as the same property. PUT changes state but is still idempotent.',
    hints: ['Which method is defined as "create something new each time"?', 'Is a state change allowed in an idempotent method?'],
    sources: HT,
  },
  {
    id: 'q-b1-2', topicId: 'b1-http', kind: 'find-bug', difficulty: 2,
    prompt: 'What is wrong with this handler, and what does it break in production?',
    code: `@app.get("/orders/{order_id}")
def read_order(order_id: str):
    row = store.get(order_id)
    if row is None:
        return {"error": "not found"}
    return row`,
    explanation: 'It returns 200 with an error body. Proxies, caches, retry policies and client libraries read the status line, so a missing order looks like a success everywhere except inside this code. It should raise a 404.',
    misconception: 'Assuming the client inspects the body to decide success.',
    hints: ['What status does the client see?', 'What does a retry policy do with a 200?'],
    sources: HT,
  },
  {
    id: 'q-b1-3', topicId: 'b1-http', kind: 'scenario', difficulty: 3,
    prompt: 'A mobile client times out waiting for `POST /v1/orders` and retries once. Support finds two identical orders for one tap. Explain what happened, give two different fixes, and say how you would verify the fix holds under a real retry.',
    modelAnswer: 'POST is not idempotent: the first request may have been applied even though the client never saw the response, so the retry created a second order. Fix one: let the client generate the order id and use PUT /v1/orders/{id}, which is idempotent by the protocol. Fix two: keep POST and require an Idempotency-Key header; the server stores the key with the response and replays it on a repeat, rejecting the same key with a different body. Verify by sending the same request twice with the same key and asserting one row exists and both responses are identical, plus a test that a second key with a different body returns 422.',
    rubric: ['Names POST as non-idempotent and the timeout as the trigger', 'Gives a PUT-with-client-id or an idempotency-key fix', 'Verifies with a two-call test that asserts a single row'],
    explanation: 'A timeout tells the client nothing about whether the write was applied. The protocol only makes retries safe for idempotent methods, so POST needs the guarantee supplied by the application.',
    hints: ['What does the client know after a timeout?', 'Which method would make a retry harmless?'],
    sources: API,
  },

  // ---- b2-fastapi ----
  {
    id: 'q-b2-1', topicId: 'b2-fastapi', kind: 'mcq', difficulty: 2,
    prompt: 'What does FastAPI do with a path operation declared as plain `def` instead of `async def`?',
    choices: [
      { id: 'a', text: 'Runs it in an external threadpool and awaits the result' },
      { id: 'b', text: 'Runs it directly on the event loop' },
      { id: 'c', text: 'Rejects it at startup' },
      { id: 'd', text: 'Runs it in a separate process' },
    ],
    correct: ['a'],
    explanation: 'A plain `def` path operation is executed in an external threadpool, so a blocking library call inside it does not freeze the event loop. An `async def` handler is called directly on the loop.',
    misconception: 'Believing `async def` is always faster. For blocking libraries it is the wrong choice.',
    hints: ['Where does a blocking call go if the handler is not async?', 'What happens to the loop while a thread runs?'],
    sources: FA,
  },
  {
    id: 'q-b2-2', topicId: 'b2-fastapi', kind: 'find-bug', difficulty: 3,
    prompt: 'This endpoint works in testing and stalls the whole service under load. What is the bug and what are the two fixes?',
    code: `import requests
from fastapi import FastAPI
app = FastAPI()

@app.get("/rates")
async def rates():
    r = requests.get("https://api.example.com/rates", timeout=5)
    return r.json()`,
    explanation: '`requests` is blocking, and the handler is `async def`, so the call runs on the event loop and every other request on that worker waits for it. Fix by declaring the handler as `def` so FastAPI runs it in a threadpool, or by keeping `async def` and using an async client with `await`.',
    misconception: 'Assuming `async def` makes a blocking library asynchronous.',
    hints: ['Which call blocks?', 'Who else is waiting while it blocks?'],
    sources: FA,
  },
  {
    id: 'q-b2-3', topicId: 'b2-fastapi', kind: 'scenario', difficulty: 3,
    prompt: 'After one new endpoint was added, p99 latency across the whole service rose from 80 ms to 900 ms, and the new endpoint is not even the busiest one. The new handler is `async def` and calls a synchronous SDK that takes 800 ms. Diagnose it, give two fixes, and say how you would prove the fix.',
    modelAnswer: 'The handler runs on the event loop and the synchronous SDK call blocks it for 800 ms, so every concurrent request on that worker queues behind it. Fix one: declare the handler as plain `def` so FastAPI runs it in the threadpool. Fix two: keep `async def` and move the blocking call off the loop, for example with `run_in_threadpool` from Starlette. Prove it with a load test that sends concurrent requests to a different endpoint while the slow one is in flight, and compare p99 before and after; the queueing disappears when the loop is free.',
    rubric: ['Identifies the blocking call on the event loop', 'Gives a threadpool fix (def handler or run_in_threadpool)', 'Proves it with a concurrent load test rather than a single request'],
    explanation: 'One blocked event loop serialises every request handled by that worker, so an unrelated endpoint inherits the latency of the slow one.',
    hints: ['How many requests share one event loop?', 'What does a single-request test hide?'],
    sources: FA,
  },

  // ---- b3-middleware ----
  {
    id: 'q-b3-1', topicId: 'b3-middleware', kind: 'mcq', difficulty: 2,
    prompt: 'In FastAPI, when does the code after the `yield` in a `yield` dependency run?',
    choices: [
      { id: 'a', text: 'After the response has passed back out through the middleware' },
      { id: 'b', text: 'Immediately after the path operation returns, before any middleware' },
      { id: 'c', text: 'Only if the request raises an exception' },
      { id: 'd', text: 'At application shutdown' },
    ],
    correct: ['a'],
    explanation: 'The documented ordering is that the exit code of a dependency with `yield` runs after the middleware. A middleware therefore cannot assume a session dependency has already been torn down.',
    misconception: 'Assuming dependencies finish before middleware runs.',
    hints: ['Which layer wraps which?', 'What does the middleware page say about yield dependencies?'],
    sources: MW,
  },
  {
    id: 'q-b3-2', topicId: 'b3-middleware', kind: 'find-bug', difficulty: 3,
    prompt: 'This dependency is meant to reject a transfer when the balance is too low. What is wrong with putting the rule here?',
    code: `class TransferIn(BaseModel):
    to_account: str
    amount: Decimal

    @field_validator("amount")
    def check_funds(cls, v, info):
        account = load_account(info.data["to_account"])   # needs the database
        if account.balance < v:
            raise ValueError("insufficient funds")
        return v`,
    explanation: 'A validator runs during parsing, before the handler, with no reliable access to the database or the current user, and its failure becomes a 422 validation error rather than a domain conflict. Business rules belong in the service layer, where the state is available and the response can be a 409.',
    misconception: 'Treating every check as a validation problem because it lives near the model.',
    hints: ['What is available inside a validator?', 'What status does a validator failure produce?'],
    sources: [SRC.pydanticValidators.url, SRC.fastapiDeps.url],
  },
  {
    id: 'q-b3-3', topicId: 'b3-middleware', kind: 'scenario', difficulty: 3,
    prompt: 'A team adds an authentication middleware and a logging middleware. Logs now show rejected requests as authenticated, and some 401 responses have no log line at all. Explain the cause, give the fix, and say how you decide the order in future.',
    modelAnswer: 'Middleware stacks, and the one added last is the outermost: it sees the request first and the response last. With logging added last, it runs before authentication and again after authentication has already short-circuited the request, so the log records a state that is not the outcome and the rejected path may not reach the inner layer at all. Fix by ordering deliberately: add logging first so it wraps the handler, or move the auth decision into a per-route dependency that records the outcome explicitly. Decide the order by asking which layer must observe the final response, and keep the auth decision where the failure can be attributed to a route.',
    rubric: ['Explains the stacking order (last added is outermost)', 'Gives an ordering or dependency-based fix', 'States a rule for choosing the order'],
    explanation: 'Execution order is the whole answer: a middleware sees the request before the layers inside it and the response after them, so its position decides what it can observe.',
    hints: ['Which middleware sees the request first?', 'What does the outer layer see when an inner layer returns early?'],
    sources: MW,
  },

  // ---- b4-errors ----
  {
    id: 'q-b4-1', topicId: 'b4-errors', kind: 'mcq', difficulty: 2,
    prompt: 'A request is well formed but conflicts with current state, for example a transfer with insufficient funds. Which status code describes it?',
    choices: [
      { id: 'a', text: '409 Conflict' },
      { id: 'b', text: '400 Bad Request' },
      { id: 'c', text: '422 Unprocessable Content' },
      { id: 'd', text: '500 Internal Server Error' },
    ],
    correct: ['a'],
    explanation: 'The request is syntactically and semantically valid; it conflicts with the current state of the resource. 409 is that answer, and it tells the client to re-read state rather than to fix the request body.',
    misconception: 'Reaching for 400 for everything the client did not expect.',
    hints: ['Did the client send something malformed?', 'Does the client need to re-read state?'],
    sources: ER,
  },
  {
    id: 'q-b4-2', topicId: 'b4-errors', kind: 'find-bug', difficulty: 3,
    prompt: 'What is wrong with this error handling, and what does it cost during an incident?',
    code: `@app.get("/orders/{order_id}")
def read_order(order_id: str):
    try:
        return store.get(order_id)
    except Exception as e:
        return {"error": str(e)}`,
    explanation: 'Every failure becomes a 200 with the exception text. The status line says success, so retries and monitoring see no error, and the exception string leaks internals to the client while the traceback is never logged. It should log once with a request id and return the right status, keeping the detail out of the response.',
    misconception: 'Thinking that catching everything and returning it is defensive programming.',
    hints: ['What status does the client see?', 'Where is the traceback recorded?'],
    sources: ER,
  },
  {
    id: 'q-b4-3', topicId: 'b4-errors', kind: 'scenario', difficulty: 3,
    prompt: 'A customer reports "internal server error" and support cannot trace it: the logs show only `ERROR root: something failed`. Name three concrete changes that make the next incident findable in under a minute, and say why each one helps.',
    modelAnswer: 'One: log at the boundary with `logger.exception` and the request id and path, so the traceback is recorded once with the key that identifies the request. Two: return the request id in the 500 body, so support can quote one identifier and it matches the log line. Three: use a named logger per module and put variable context in `extra`, so the line is queryable instead of being a sentence. Together they give one identifier that travels from the user to the log and a single recorded traceback at the layer that produced the response.',
    rubric: ['Logs the traceback once at the boundary with a request id', 'Returns the request id to the client', 'Makes the log line structured and queryable'],
    explanation: 'A 500 is only debuggable if one identifier connects the user report to a log entry that carries the traceback exactly once.',
    hints: ['What does the user have that the log also has?', 'How many times should one failure be logged?'],
    sources: ER,
  },

  // ---- b5-apidesign ----
  {
    id: 'q-b5-1', topicId: 'b5-apidesign', kind: 'mcq', difficulty: 2,
    prompt: 'Why does offset pagination repeat rows when the table is being written to between pages?',
    choices: [
      { id: 'a', text: 'An insert shifts every later row, so the offset no longer points at the same boundary' },
      { id: 'b', text: 'The database returns rows in a random order every time' },
      { id: 'c', text: 'OFFSET is not supported on large tables' },
      { id: 'd', text: 'The client caches the previous page' },
    ],
    correct: ['a'],
    explanation: 'OFFSET counts rows from the start, so a new row at the top pushes everything down by one and the next page begins one row earlier than intended. A cursor keyed on the last row seen does not move.',
    misconception: 'Assuming a stable ORDER BY makes offset pagination stable under inserts.',
    hints: ['What does OFFSET count?', 'What happens to positions when a row is inserted above them?'],
    sources: API,
  },
  {
    id: 'q-b5-2', topicId: 'b5-apidesign', kind: 'find-bug', difficulty: 3,
    prompt: 'This pagination is used on a table that receives constant inserts. What goes wrong for the client, and what replaces it?',
    code: `SELECT id, created_at, total
FROM orders
ORDER BY created_at DESC
LIMIT 20 OFFSET :page * 20;`,
    explanation: 'Each page is a position from the top, so an insert between requests shifts the boundary and the client sees a duplicate or misses a row, and deep pages get slower because the skipped rows are still walked. Replace it with a cursor on a unique ordered key such as (created_at, id) and a WHERE clause against the last row seen.',
    misconception: 'Believing ORDER BY makes the page boundary stable.',
    hints: ['What does the boundary depend on?', 'Is a timestamp alone unique?'],
    sources: API,
  },
  {
    id: 'q-b5-3', topicId: 'b5-apidesign', kind: 'scenario', difficulty: 3,
    prompt: 'Design the retry behaviour for `POST /v1/payments` so a client retry can never charge twice. Say what the client sends, what the server stores, and what it returns for a first call, an identical retry, the same key with a different body, and a duplicate caught by a unique constraint.',
    modelAnswer: 'The client sends an `Idempotency-Key` header generated per attempt-group. The server stores the key with a hash of the request body, the response status and the response body, plus an expiry. First call: run the handler, store the record, return 201. Identical retry: find the key, compare the body hash, replay the stored status and body with a replay marker. Same key with a different body: return 422, because the key must not be reused for a different request. Duplicate caught by a unique constraint on the payment: return 409 with the existing payment id. Verify with a test that sends the same request twice and asserts one row and identical responses.',
    rubric: ['Client sends an idempotency key', 'Server stores key with request hash and the response', 'Distinguishes replay, key reuse and a constraint conflict'],
    explanation: 'POST carries no retry guarantee, so the application supplies one by making the second attempt return the first attempt\'s result instead of doing the work again.',
    hints: ['What must the server remember to replay a response?', 'What if the same key arrives with a different body?'],
    sources: API,
  },
];
