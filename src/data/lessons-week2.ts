import type { Lesson } from '../types';
import { SRC } from './curriculum';

export const week2Lessons: Lesson[] = [
  {
    topicId: 'a6-typing',
    objectives: [
      'Annotate functions and data structures with typing constructs',
      'Explain that hints are not runtime checks and what fills that gap',
      'Validate external input with a Pydantic model and custom validators',
    ],
    sections: [
      {
        heading: 'Hints are for tools, not for the interpreter',
        paragraphs: [
          'PEP 484 introduced function and variable annotations for static analysis. Python stores them in `__annotations__` and does not enforce them: passing a string where `int` is declared runs normally until the value is used.',
          'The value is in what tools do with them: type checkers catch wrong calls before runtime, IDEs complete attribute names, and readers see the intended contract without reading the body.',
        ],
      },
      {
        heading: 'The constructs worth knowing',
        paragraphs: [
          '`list[str]`, `dict[str, int]` and `tuple[int, str]` describe containers. `X | None` means the value may be missing. `Literal["small", "large"]` restricts to specific values. `Callable[[int], str]` describes a function.',
          '`Protocol` describes structure: any object with matching methods satisfies it, without inheritance. `TypedDict` describes a dict with known keys, which is common for JSON payloads.',
        ],
      },
      {
        heading: 'Where runtime validation actually happens',
        paragraphs: [
          'Hints stop at the process boundary. Anything arriving from outside, such as an HTTP body, an environment variable or a file, is untyped data until something validates it.',
          'Pydantic fills that gap: a `BaseModel` declares fields with types and constraints, validates input on construction, coerces where it is safe, and raises `ValidationError` with a structured list of problems.',
        ],
      },
      {
        heading: 'Validators in Pydantic v2',
        paragraphs: [
          'A field validator runs on one field. `@field_validator("name")` defaults to `mode="after"`, which runs after the field has been validated and coerced; `mode="before"` sees the raw input. The validator must return the value it wants stored.',
          'A model validator runs on the whole model. `@model_validator(mode="after")` is the post-initialisation hook used for rules that span fields, such as "max_tokens must be smaller than the context budget".',
          'The same checks can be written in the annotated style with `BeforeValidator` and `AfterValidator` inside `Annotated`, which is useful for reusable field types.',
        ],
      },
      {
        heading: 'Keep models at the boundary',
        paragraphs: [
          'Request and response models belong to the transport layer. Turning them into domain objects keeps validation rules from spreading into business logic, and lets the API change without rewriting the core.',
          'A validator that needs a database lookup is a design smell: that is a business rule, not a shape rule.',
        ],
      },
    ],
    examples: [
      {
        title: 'A typed function',
        code: `from typing import Protocol

class Embedder(Protocol):
    def embed(self, text: str) -> list[float]: ...

def mean_vector(embedder: Embedder, texts: list[str]) -> list[float]:
    vectors = [embedder.embed(t) for t in texts]
    if not vectors:
        raise ValueError("no texts")
    dim = len(vectors[0])
    return [sum(v[i] for v in vectors) / len(vectors) for i in range(dim)]`,
        note: 'Any object with a matching embed method satisfies Embedder; no inheritance needed.',
      },
      {
        title: 'Pydantic validation at the edge',
        code: `from pydantic import BaseModel, Field, ValidationError, field_validator

class GenerateRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=8000)
    max_tokens: int = Field(default=256, ge=1, le=4096)
    temperature: float = Field(default=0.2, ge=0.0, le=2.0)

    @field_validator("prompt")
    @classmethod
    def no_blank_prompt(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("prompt must not be blank")
        return value.strip()

try:
    GenerateRequest(prompt="   ")
except ValidationError as exc:
    print(exc.error_count())    # 1`,
        note: 'Field constraints cover ranges and lengths; the validator covers the rule a constraint cannot express.',
      },
      {
        title: 'Cross-field rule with a model validator',
        code: `from pydantic import BaseModel, model_validator

class Budget(BaseModel):
    context_limit: int
    max_tokens: int

    @model_validator(mode="after")
    def fits_context(self):
        if self.max_tokens >= self.context_limit:
            raise ValueError("max_tokens must be below the context limit")
        return self`,
        note: 'mode="after" validators are instance methods and must return the model.',
      },
    ],
    useCases: [
      'Validating an inference request before it reaches a provider, so a bad payload fails fast and cheaply.',
      'Parsing environment configuration once at startup into a typed settings model instead of scattered `os.environ` reads.',
      'Defining a response model so the API contract is documented and drift is caught in tests.',
    ],
    mistakes: [
      {
        mistake: 'Assuming type hints validate input at runtime.',
        why: 'Annotations are metadata. A JSON body declared as `int` still arrives as a string unless something validates it.',
        fix: 'Validate external data with Pydantic or explicit checks at the boundary.',
      },
      {
        mistake: 'Typing everything as `Any` to silence the checker.',
        why: 'It removes the information the checker needs, so real mismatches go unreported.',
        fix: 'Use a Protocol, TypedDict or a concrete model to describe the actual shape.',
      },
      {
        mistake: 'Doing database lookups inside a Pydantic validator.',
        why: 'Validation should be pure and fast; I/O in a validator makes models hard to construct and test.',
        fix: 'Validate shape only, then run business rules in a service function.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Define a `ChatRequest` model with `messages: list[Message]`, `model: Literal["small", "large"]`, `max_tokens` bounded 1..2048, and a model validator that rejects an empty message list. Write one test for a valid payload and one for each rejection.',
        solution: `from typing import Literal
from pydantic import BaseModel, Field, ValidationError, model_validator

class Message(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(min_length=1)

class ChatRequest(BaseModel):
    messages: list[Message]
    model: Literal["small", "large"] = "small"
    max_tokens: int = Field(default=512, ge=1, le=2048)

    @model_validator(mode="after")
    def at_least_one_message(self):
        if not self.messages:
            raise ValueError("messages must not be empty")
        return self

import pytest

def test_valid():
    req = ChatRequest(messages=[{"role": "user", "content": "hi"}])
    assert req.max_tokens == 512

@pytest.mark.parametrize("payload", [
    {"messages": []},
    {"messages": [{"role": "user", "content": ""}]},
    {"messages": [{"role": "user", "content": "hi"}], "max_tokens": 0},
])
def test_invalid(payload):
    with pytest.raises(ValidationError):
        ChatRequest(**payload)`,
        note: 'Nested models validate their own fields, so the parametrised cases cover both layers.',
      },
      {
        kind: 'debugging',
        prompt: 'This endpoint crashes with a 500 when `max_tokens` arrives as the string "lots". Explain what is missing and where the check belongs.',
        solution: `# The handler used the raw dict:
#   tokens = body["max_tokens"]        # "lots"
#   provider.generate(prompt, tokens)  # TypeError deep inside the provider client
#
# Validate at the boundary:
class GenerateRequest(BaseModel):
    max_tokens: int = Field(ge=1, le=4096)

# FastAPI turns the ValidationError into a 422 before the handler runs.`,
        note: 'Without boundary validation the failure surfaces deep in the stack, as a 500 with no useful message.',
      },
    ],
    interviewQuestions: [
      'Do Python type hints enforce anything at runtime?',
      'What is the difference between a Protocol and an abstract base class?',
      'Where should request validation live in a FastAPI service, and why?',
      'What does a Pydantic model validator do that a field validator cannot?',
    ],
    sources: [SRC.pep484, SRC.pyTyping, SRC.pydantic],
  },

  {
    topicId: 'a7-imports',
    objectives: [
      'Explain how Python resolves imports and why a src layout avoids surprises',
      'Structure a small backend package with clear module boundaries',
      'Recognise circular imports and the common ways to break them',
    ],
    sections: [
      {
        heading: 'How an import is resolved',
        paragraphs: [
          '`import x` asks the import system to find `x` on `sys.path`, in order: the script directory (or the current directory for `-c`), `PYTHONPATH`, then the standard library and site-packages. The first match wins, which is why a local file named `logging.py` breaks every library that imports `logging`.',
          'Each module is executed once and cached in `sys.modules`. Later imports reuse the cached object, so module-level code is setup code that runs exactly once per process.',
        ],
      },
      {
        heading: 'Packages and the src layout',
        paragraphs: [
          'A package is a directory of modules. Putting the package under `src/` and installing it (editable) means the code under test is the installed package, not whatever file happens to be in the working directory.',
          'Absolute imports inside a package (`from app.db import pool`) are unambiguous. Relative imports (`from .db import pool`) are shorter but harder to read from outside the package.',
        ],
      },
      {
        heading: 'Import-time side effects',
        paragraphs: [
          'Anything at module level runs on import: opening connections, reading environment variables, starting threads. That makes tests slow and unpredictable and turns a config error into an import failure.',
          'Keep module level to definitions. Open resources in an explicit `create_app()` or lifespan hook, and guard command-line entry points with `if __name__ == "__main__":`.',
        ],
      },
      {
        heading: 'Circular imports',
        paragraphs: [
          'A cycle appears when module A imports B at the top and B imports A at the top. Python can leave one module partially initialised, so the second import sees a name that does not exist yet.',
          'Fixes in order of preference: move shared types into a third module both can import; import inside the function that needs it; import the module rather than a name from it.',
        ],
      },
    ],
    examples: [
      {
        title: 'A small service layout',
        code: `service/
  pyproject.toml
  src/
    app/
      __init__.py
      main.py          # create_app(), no side effects on import
      config.py        # settings loaded once
      api/
        routes.py
      core/
        models.py      # shared types, no imports from api/
      db/
        pool.py
  tests/
    test_routes.py`,
        note: 'Dependencies point one way: api -> core -> db. Shared types live below both.',
      },
      {
        title: 'Guarding the entry point',
        code: `def main() -> None:
    settings = load_settings()
    app = create_app(settings)
    run(app)

if __name__ == "__main__":
    main()`,
        note: 'Importing this module no longer starts a server, which is what makes it testable.',
      },
      {
        title: 'Breaking a cycle',
        code: `# before: routes.py imports services.py and services.py imports routes.py
# after: both import models.py, and the service takes what it needs as an argument

# core/models.py
class Job(BaseModel):
    id: str
    status: str

# core/service.py
def start_job(job: Job) -> None: ...

# api/routes.py
from app.core.models import Job
from app.core.service import start_job`,
        note: 'Shared types move down a layer; the cycle disappears instead of being patched with a local import.',
      },
    ],
    useCases: [
      'Preventing a test suite from opening a real database connection just because a module was imported.',
      'Keeping a worker process and an API process on the same core package without importing each other\'s frameworks.',
      'Making an editable install the single source of truth so tests cannot pass against a stale copy.',
    ],
    mistakes: [
      {
        mistake: 'Naming a module after a standard library module.',
        why: 'The local file shadows the stdlib on `sys.path` and breaks unrelated libraries.',
        fix: 'Use a project-specific name (`app_logging.py`, not `logging.py`).',
      },
      {
        mistake: 'Doing I/O at import time.',
        why: 'Import becomes an environment-dependent side effect, so tests and CLIs behave differently.',
        fix: 'Expose a factory or lifespan hook and call it explicitly.',
      },
      {
        mistake: 'Fixing every circular import with a function-level import.',
        why: 'It hides the cycle but keeps the tangled design, and can fail at runtime in another order.',
        fix: 'Move shared types into a lower module so dependencies point one way.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Take a flat script that connects to a database at module level and serves two routes, and restructure it into a package with `create_app()`, a settings module and a route module. Describe the import direction.',
        solution: `# src/app/config.py
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    database_url: str

# src/app/db.py
def make_pool(settings): ...

# src/app/api/routes.py
def register(app, deps): ...

# src/app/main.py
def create_app(settings=None):
    settings = settings or Settings()
    app = FastAPI()
    register(app, {"pool": make_pool(settings)})
    return app

# imports flow: main -> api -> (deps passed in), main -> db, main -> config`,
        note: 'Nothing is created at import time, so tests can build an app with a fake pool.',
      },
      {
        kind: 'debugging',
        prompt: 'A new file `queue.py` in the project breaks a third-party library with an ImportError about a missing attribute. What happened and how do you confirm it?',
        solution: `# The local queue.py shadows the standard library's queue module.
# Confirm:
import queue
print(queue.__file__)   # points at your project file, not the stdlib
# Fix: rename the module (for example job_queue.py) and remove stale __pycache__`,
        note: 'Printing the resolved file path is the fastest way to prove a shadowing problem.',
      },
    ],
    interviewQuestions: [
      'How does Python decide which module an import statement loads?',
      'Why is module-level I/O a problem for testing?',
      'What causes a circular import and how do you remove it properly?',
      'What does an editable install do differently from copying files?',
    ],
    sources: [SRC.pyTut, SRC.pyVenv],
  },

  {
    topicId: 'a8-pytest',
    objectives: [
      'Write focused tests with plain asserts, fixtures and parametrisation',
      'Choose fixture scope deliberately and explain the trade-off',
      'Decide what to mock and what to test for real',
    ],
    sections: [
      {
        heading: 'Tests are functions with asserts',
        paragraphs: [
          'pytest collects files named `test_*.py` and functions named `test_*`. A test fails when an assert fails, and assertion rewriting prints the compared values, so there is no need for special assertion methods.',
          'A good test has one reason to fail. When several assertions describe one behaviour, keep them together; when they describe different behaviours, split them.',
        ],
      },
      {
        heading: 'Fixtures are dependency injection for tests',
        paragraphs: [
          'A fixture is a function decorated with `@pytest.fixture`. A test requests it by parameter name, and pytest builds it. That replaces most setup code and makes dependencies visible in the signature.',
          'Scope controls lifetime: `function` (default, a fresh value per test), `class`, `module`, `package` or `session`. Wider scope is faster but shares state, so a mutation in one test can break another.',
          'A fixture that yields hands control back at the `yield` and runs teardown afterwards, even if the test fails. Fixtures defined in `conftest.py` are available to every test in that directory tree.',
        ],
      },
      {
        heading: 'Parametrisation beats copy-paste',
        paragraphs: [
          '`@pytest.mark.parametrize` runs one test body against a table of inputs and expected outputs. Each case reports separately, so a failure names the exact input.',
          'This is the right tool for boundary cases: zero, negative, empty, maximum, and one past the maximum.',
        ],
      },
      {
        heading: 'Mock at the boundary, not in the middle',
        paragraphs: [
          'Mock what you do not control: HTTP calls, clocks, randomness, the network. Use `monkeypatch` to set environment variables and attributes for the duration of a test, and `unittest.mock.patch` for callables.',
          'Do not mock the unit you are testing, and do not mock your own data structures; a fake with real behaviour catches more bugs than a mock that returns a canned value.',
        ],
      },
      {
        heading: 'Test shape for a service',
        paragraphs: [
          'Many fast unit tests for pure logic, a smaller number of integration tests for the database and HTTP layer, and one test per critical path end to end. The mix matters more than the total count.',
        ],
      },
    ],
    examples: [
      {
        title: 'A fixture with teardown',
        code: `import pytest

@pytest.fixture
def temp_cache(tmp_path):
    cache = {"path": tmp_path / "cache.json", "items": {}}
    yield cache
    cache["items"].clear()      # teardown runs even if the test fails

def test_cache_starts_empty(temp_cache):
    assert temp_cache["items"] == {}`,
        note: 'The yield split is the fixture equivalent of a context manager.',
      },
      {
        title: 'Parametrised boundary cases',
        code: `import pytest

def clamp(value, low, high):
    return max(low, min(value, high))

@pytest.mark.parametrize("value,expected", [
    (-1, 0),
    (0, 0),
    (5, 5),
    (10, 10),
    (11, 10),
])
def test_clamp(value, expected):
    assert clamp(value, 0, 10) == expected`,
        note: 'Each row is a separate test id, so a failure points at the exact boundary that broke.',
      },
      {
        title: 'Patching the clock instead of sleeping',
        code: `import time

def is_expired(created_at, ttl_seconds):
    return (time.time() - created_at) > ttl_seconds

def test_expired(monkeypatch):
    monkeypatch.setattr(time, "time", lambda: 1000.0)
    assert is_expired(created_at=900.0, ttl_seconds=50)
    assert not is_expired(created_at=960.0, ttl_seconds=50)`,
        note: 'Controlling time makes the test instant and deterministic.',
      },
    ],
    useCases: [
      'A parametrised test for a token-bucket limiter covering burst, steady state and refill.',
      'An integration test that runs a request through the app with a temporary database and asserts the response and the stored row.',
      'A regression test for a bug fix, written first and kept forever.',
    ],
    mistakes: [
      {
        mistake: 'A session-scoped fixture that tests mutate.',
        why: 'The shared object carries state between tests, so results depend on execution order.',
        fix: 'Keep mutable fixtures function-scoped, or reset state explicitly in the fixture.',
      },
      {
        mistake: 'Mocking the function under test.',
        why: 'The test then asserts that a mock was called, not that the behaviour is correct.',
        fix: 'Call the real implementation and mock only its external dependencies.',
      },
      {
        mistake: 'Testing implementation details such as private method calls.',
        why: 'Refactoring breaks tests without changing behaviour, and the tests stop protecting anything real.',
        fix: 'Assert on observable outcomes: return values, stored state, emitted events.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write tests for a token-bucket limiter with `allow(cost)` that starts with capacity 5 and refills 1 token per second. Cover: a burst of 5 passes, the 6th fails, refill after time passes, and cost larger than capacity. Control time with monkeypatch.',
        solution: `import pytest, time

class Bucket:
    def __init__(self, capacity=5, refill_per_sec=1.0, now=None):
        self.capacity = capacity
        self.refill = refill_per_sec
        self.tokens = float(capacity)
        self.last = (now or time.time)()
        self._now = now or time.time
    def allow(self, cost=1):
        now = self._now()
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.refill)
        self.last = now
        if cost > self.capacity or self.tokens < cost:
            return False
        self.tokens -= cost
        return True

@pytest.fixture
def clock(monkeypatch):
    state = {"t": 1000.0}
    monkeypatch.setattr(time, "time", lambda: state["t"])
    return state

def test_burst_then_reject(clock):
    b = Bucket()
    assert all(b.allow() for _ in range(5))
    assert not b.allow()

def test_refill(clock):
    b = Bucket()
    for _ in range(5):
        b.allow()
    clock["t"] += 2
    assert b.allow()

def test_cost_above_capacity():
    b = Bucket()
    assert not b.allow(cost=6)`,
        note: 'Passing an injectable clock is cleaner than patching time inside the class; both work, but explicit is easier to read.',
      },
      {
        kind: 'debugging',
        prompt: 'These two tests pass alone and fail together. Explain the cause and the fix.\n\n```python\n@pytest.fixture(scope="session")\ndef store():\n    return {"items": []}\n\ndef test_add(store):\n    store["items"].append(1)\n    assert store["items"] == [1]\n\ndef test_empty(store):\n    assert store["items"] == []\n```',
        solution: `# The session-scoped fixture is one shared dict for the whole run.
# Fix: function scope, or clear it in teardown.

@pytest.fixture
def store():
    return {"items": []}

# or keep session scope for an expensive resource and reset state per test:
@pytest.fixture(scope="session")
def store():
    s = {"items": []}
    yield s
    s["items"].clear()`,
        note: 'Order-dependent failures are almost always shared mutable fixture state.',
      },
    ],
    interviewQuestions: [
      'What fixture scopes does pytest offer and what does each trade off?',
      'When should you use a mock instead of a fake?',
      'How do you test code that depends on the current time?',
      'What makes a test suite trustworthy?',
    ],
    sources: [SRC.pytest, SRC.pyCompound],
  },

  {
    topicId: 'a9-debug',
    objectives: [
      'Use pdb breakpoints, stepping and post-mortem debugging',
      'Profile a slow function with cProfile and read the output',
      'Choose between logging, a debugger and a profiler for a given bug',
    ],
    sections: [
      {
        heading: 'Reproduce before you read code',
        paragraphs: [
          'The first job is a failing case you can run in seconds: the smallest input that shows the bug. A bug you can reproduce is a bug you can bisect, instrument and test.',
          'If the bug only appears in production, capture the input and the relevant state (request id, payload, environment) and replay it locally.',
        ],
      },
      {
        heading: 'The debugger, briefly',
        paragraphs: [
          '`breakpoint()` drops into pdb at that line. The commands that cover most sessions: `n` next line, `s` step into, `c` continue, `l` list source, `p expr` print, `pp expr` pretty print, `w` where (stack), `b file:line` set a breakpoint, `q` quit.',
          '`python -m pdb script.py` and then `c` lets you inspect a crash after the fact: when the exception hits, `p` and `w` show the values and the stack. `PYTHONBREAKPOINT=0` disables `breakpoint()` without editing code.',
        ],
      },
      {
        heading: 'Logging is for what you cannot attach a debugger to',
        paragraphs: [
          'In a running service you cannot step through a request. Log the values that decide the branch, with a correlation id, at the level that matches their value: debug for detail, info for state changes, warning for recoverable problems, error for failures that need attention.',
          'Use the logging module rather than print so levels, formatting and handlers are configurable per environment.',
        ],
      },
      {
        heading: 'Profiling finds the hot spot',
        paragraphs: [
          '`python -m cProfile -s cumtime script.py` reports time per function including callees; `-s tottime` shows time in the function itself. Read `cumtime` to find the expensive path, then `tottime` to see whether the cost is local or in a dependency.',
          '`timeit` answers a narrow question: which of these two implementations is faster for a small operation. It does not tell you where a program spends its time.',
        ],
      },
      {
        heading: 'Pick the tool from the symptom',
        paragraphs: [
          'Wrong value at a known place: debugger. Wrong behaviour somewhere in a request: structured logging with a correlation id. Slow: profiler. High memory: allocation tracing with tracemalloc. Crash in production: capture the traceback and the inputs, then reproduce.',
        ],
      },
    ],
    examples: [
      {
        title: 'A debugger session',
        code: `def apply_discount(price, percent):
    discount = price * percent / 100
    return price - discount

def checkout(items):
    total = sum(i["price"] for i in items)
    breakpoint()                 # (Pdb) p total  /  p items
    return apply_discount(total, 10)`,
        note: 'A breakpoint placed before the suspicious call lets you inspect inputs instead of guessing.',
      },
      {
        title: 'Profiling output',
        code: `$ python -m cProfile -s cumtime slow.py
   ncalls  tottime  percall  cumtime  percall filename:lineno(function)
        1    0.000    0.000    2.104    2.104 slow.py:1(<module>)
        1    0.001    0.001    2.100    2.100 slow.py:12(fetch_all)
     1000    0.020    0.000    2.090    0.002 slow.py:5(fetch_one)`,
        note: '1000 calls to fetch_one dominate; the fix belongs there, not in the loop that calls it.',
      },
      {
        title: 'Post-mortem debugging',
        code: `$ python -m pdb buggy.py
> /app/buggy.py(3)<module>()
(Pdb) c
Traceback (most recent call last):
  ...
KeyError: 'tokens'
(Pdb) w
(Pdb) p response
{'usage': {}}`,
        note: 'After the crash, pdb keeps the frame so you can inspect the actual failing data.',
      },
    ],
    useCases: [
      'A provider client returning malformed JSON that only fails for one model name.',
      'An endpoint whose p95 latency doubled after a release; cProfile shows an accidental per-request client construction.',
      'A memory leak investigated with tracemalloc snapshots rather than guesses.',
    ],
    mistakes: [
      {
        mistake: 'Changing several things at once while debugging.',
        why: 'You cannot tell which change fixed it, and you may keep an unnecessary change.',
        fix: 'One hypothesis, one change, one verification.',
      },
      {
        mistake: 'Optimising before measuring.',
        why: 'Intuition about hot spots is usually wrong; effort lands on code that is not the bottleneck.',
        fix: 'Profile first, then optimise the function that actually dominates.',
      },
      {
        mistake: 'Leaving print debugging in production code.',
        why: 'It bypasses log configuration, cannot be filtered by level and can leak payload data.',
        fix: 'Use the logging module with a module-level logger.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Profile a function that builds a list with repeated `in` checks over 20k items, identify the hot spot, then fix it and re-profile. Record both timings.',
        solution: `import cProfile, pstats

def slow(items):
    seen = []
    for item in items:
        if item not in seen:      # O(n) membership
            seen.append(item)
    return seen

def fast(items):
    seen, out = set(), []
    for item in items:
        if item not in seen:
            seen.add(item)
            out.append(item)
    return out

cProfile.run("slow(list(range(20000)))", "/tmp/slow.prof")
pstats.Stats("/tmp/slow.prof").sort_stats("cumtime").print_stats(3)`,
        note: 'The profile points at list membership; the set version is linear and preserves order.',
      },
      {
        kind: 'debugging',
        prompt: 'A handler returns 500 only for one tenant. Describe the exact steps you would take, naming the tool at each step.',
        solution: `# 1. Reproduce: replay that tenant's request locally with the same payload.
# 2. Localise: search logs by request id and tenant id; compare with a working tenant.
# 3. Inspect: breakpoint() before the branch that differs, or add a temporary log of the deciding value.
# 4. Confirm: write a failing test with that tenant's data, fix, keep the test.
# 5. Verify: rerun the test suite and check the metric/alert that fired.`,
        note: 'Each step narrows the search space and ends with a test that prevents the regression.',
      },
    ],
    interviewQuestions: [
      'How do you debug a failure that only happens in production?',
      'What is the difference between cumtime and tottime in cProfile output?',
      'When is print debugging acceptable?',
      'How would you find a memory leak in a long-running Python service?',
    ],
    sources: [SRC.pyPdb, SRC.pyProfile, SRC.pyLogging],
  },

  {
    topicId: 'a10-env',
    objectives: [
      'Create and use an isolated environment with venv',
      'Describe what a dependency lock adds over an unpinned install',
      'Explain how a package is discovered and installed',
    ],
    sections: [
      {
        heading: 'Why environments exist',
        paragraphs: [
          'Packages install into a site-packages directory attached to one interpreter. Two projects that need different versions of the same library cannot share that directory safely, so each project gets its own environment.',
          '`python -m venv .venv` creates one. Activating it puts its `bin` (or `Scripts`) directory first on PATH, so `python` and `pip` resolve to that interpreter.',
        ],
      },
      {
        heading: 'Declaring dependencies',
        paragraphs: [
          '`pyproject.toml` declares what the project needs and how it is built. A requirements file is a simpler alternative that many services still use.',
          'A lock file records the exact resolved versions, including transitive dependencies, with hashes. Without one, two installs of the same requirements can produce different trees months apart, which is how "works on my machine" starts.',
        ],
      },
      {
        heading: 'What installation actually does',
        paragraphs: [
          'pip resolves the dependency graph, downloads a wheel (a built distribution) or an sdist (source), then installs into site-packages. Wheels avoid a compile step, which is why binary dependencies prefer them.',
          'Packages declare console entry points, which is how a command like `uvicorn` appears on PATH after install.',
        ],
      },
      {
        heading: 'Environments are not containers',
        paragraphs: [
          'A venv isolates Python packages only. It does not isolate the OS, system libraries or the Python version itself. A container does that, which is why production ships containers and developers use venvs.',
        ],
      },
    ],
    examples: [
      {
        title: 'Project setup',
        code: `python -m venv .venv
source .venv/bin/activate          # Windows: .venv\\Scripts\\activate
python -m pip install --upgrade pip
pip install -e ".[dev]"            # editable install with dev extras
python -c "import sys; print(sys.prefix)"`,
        note: '`sys.prefix` proves which interpreter is active when an import fails.',
      },
      {
        title: 'Minimal pyproject',
        code: `[project]
name = "llm-gateway"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = ["fastapi>=0.110", "httpx>=0.27", "pydantic>=2.6"]

[project.optional-dependencies]
dev = ["pytest>=8", "ruff>=0.4"]

[project.scripts]
gateway = "gateway.main:main"`,
        note: 'The scripts table is what creates the `gateway` command on PATH.',
      },
    ],
    useCases: [
      'Reproducing a bug in the exact dependency versions production runs.',
      'Keeping a heavyweight ML dependency out of the API service environment.',
      'Onboarding a second machine with one command instead of a wiki page of installs.',
    ],
    mistakes: [
      {
        mistake: 'Committing the virtual environment directory.',
        why: 'It contains machine-specific binaries and can be gigabytes.',
        fix: 'Add `.venv/` to `.gitignore` and commit the dependency declaration and lock file.',
      },
      {
        mistake: 'Installing with sudo or into the system interpreter.',
        why: 'It can break the OS package manager\'s Python and hides missing project dependencies.',
        fix: 'Always install into a project environment.',
      },
      {
        mistake: 'Unpinned dependencies in production.',
        why: 'A transitive release can change behaviour between deploys with no code change.',
        fix: 'Lock the resolved set and update deliberately.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Create a project with `pyproject.toml`, a venv, one dependency, and an editable install. Then run `python -c "import sys; print(sys.prefix)"` and explain what it proves.',
        solution: `python -m venv .venv && source .venv/bin/activate
pip install -e .
python -c "import sys; print(sys.prefix)"
# Prints the .venv path, proving the active interpreter is the project one,
# so imports resolve from .venv/lib/pythonX/site-packages.`,
        note: 'Checking sys.prefix is the fastest way to diagnose a "module not found" that is really a wrong interpreter.',
      },
      {
        kind: 'debugging',
        prompt: 'A teammate gets ModuleNotFoundError for a dependency that is installed. What are the three most likely causes and how do you check each?',
        solution: `# 1. Wrong interpreter active: python -c "import sys; print(sys.executable)"
# 2. Package installed in a different environment: pip -V  (compare paths)
# 3. Local module shadowing the package: python -c "import x; print(x.__file__)"`,
        note: 'All three are answered by printing which interpreter, which pip and which file were resolved.',
      },
    ],
    interviewQuestions: [
      'What does a virtual environment isolate, and what does it not?',
      'Why pin dependencies in production?',
      'What is the difference between a wheel and an sdist?',
      'How does a console script get onto PATH?',
    ],
    sources: [SRC.pyVenv, SRC.pyTut],
  },

  {
    topicId: 'a11-memory',
    objectives: [
      'Explain reference counting and what it does not reclaim',
      'Describe cyclic garbage collection and the generational idea',
      'Reason about why a long-lived server grows in memory',
    ],
    sections: [
      {
        heading: 'Reference counting frees most objects immediately',
        paragraphs: [
          'CPython tracks how many references point at each object. When the count drops to zero the object is deallocated at that moment, which is why a local variable going out of scope usually frees its value right away.',
          'This is also why reference counting alone cannot reclaim cycles: two objects that reference each other each keep a count of one, even when nothing else refers to them.',
        ],
      },
      {
        heading: 'The cycle collector',
        paragraphs: [
          'The `gc` module finds groups of objects that only reference each other and collects them. It classifies objects into three generations: new objects start in the youngest, and objects that survive a collection are promoted to the next older generation, so long-lived data is scanned less often.',
          '`gc.collect()` forces a full collection. `gc.get_threshold()` reports the current thresholds and `gc.set_threshold()` changes how often collection runs. Disabling the collector is occasionally justified for a short-lived batch job and is a bad default for a server.',
        ],
      },
      {
        heading: 'What a leak looks like in a service',
        paragraphs: [
          'Most "leaks" in Python services are unbounded data structures: a cache with no limit, a registry that accumulates per-request objects, a list of tasks that is never cleared, a module-level dict keyed by request id.',
          'The second common cause is retention through references: a closure or a global holds one large object, or an exception object keeps a traceback alive that references its frames and locals.',
        ],
      },
      {
        heading: 'Measuring instead of guessing',
        paragraphs: [
          '`tracemalloc` records allocation sites and can diff two snapshots, which answers "what grew". `sys.getsizeof` returns the shallow size of one object and is misleading for containers of objects.',
          'For a service, the practical test is a soak run: steady load for an hour, RSS sampled over time, plus a tracemalloc diff between minute five and minute fifty.',
        ],
      },
    ],
    examples: [
      {
        title: 'A reference cycle',
        code: `import gc

class Node:
    def __init__(self, name):
        self.name = name
        self.peer = None

a, b = Node("a"), Node("b")
a.peer, b.peer = b, a     # cycle: refcounts never reach zero
del a, b
print(gc.collect() >= 0)  # the cycle collector reclaims them`,
        note: 'Without the collector these two objects would live for the rest of the process.',
      },
      {
        title: 'An unbounded cache is a leak',
        code: `cache = {}

def get_embedding(text):
    if text not in cache:
        cache[text] = embed(text)     # grows forever
    return cache[text]

# bounded alternative
from collections import OrderedDict
cache = OrderedDict()
MAX = 10_000

def get_embedding_bounded(text):
    if text in cache:
        cache.move_to_end(text)
        return cache[text]
    value = embed(text)
    cache[text] = value
    if len(cache) > MAX:
        cache.popitem(last=False)
    return value`,
        note: 'A cache without a size limit is a memory leak with a nice name.',
      },
      {
        title: 'Diffing allocations',
        code: `import tracemalloc

tracemalloc.start()
baseline = tracemalloc.take_snapshot()
run_workload()
after = tracemalloc.take_snapshot()
for stat in after.compare_to(baseline, "lineno")[:5]:
    print(stat)`,
        note: 'The diff names the line that grew, which is usually enough to find the retention.',
      },
    ],
    useCases: [
      'A gateway whose memory grows with the number of distinct prompts because the response cache is unbounded.',
      'A worker that keeps finished task objects in a registry for status lookups and never evicts them.',
      'A service that stores exceptions in a list for a debug endpoint, retaining tracebacks and their locals.',
    ],
    mistakes: [
      {
        mistake: 'Treating `sys.getsizeof` as the real size of a container.',
        why: 'It reports the container\'s own memory, not the objects it references.',
        fix: 'Measure process RSS or use tracemalloc for allocation-level answers.',
      },
      {
        mistake: 'Relying on `__del__` for cleanup.',
        why: 'It may not run for cycles, and it is unreliable at interpreter shutdown.',
        fix: 'Use context managers and explicit close paths.',
      },
      {
        mistake: 'Disabling the garbage collector to "improve performance".',
        why: 'Cycles accumulate and memory grows without bound; the gain is usually unmeasured.',
        fix: 'Measure first; if you must tune, adjust thresholds rather than disabling collection.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write a bounded LRU cache with a maximum size, then a soak test that inserts 50k distinct keys and asserts the size never exceeds the limit.',
        solution: `from collections import OrderedDict

class LRU:
    def __init__(self, max_items):
        self.max_items = max_items
        self.data = OrderedDict()
    def get(self, key, default=None):
        if key not in self.data:
            return default
        self.data.move_to_end(key)
        return self.data[key]
    def put(self, key, value):
        self.data[key] = value
        self.data.move_to_end(key)
        if len(self.data) > self.max_items:
            self.data.popitem(last=False)

def test_bounded():
    c = LRU(100)
    for i in range(50_000):
        c.put(i, i)
    assert len(c.data) <= 100`,
        note: 'The invariant test is the part that matters: it fails the moment the bound is broken.',
      },
      {
        kind: 'debugging',
        prompt: 'A worker\'s RSS grows by 40 MB per hour under steady load. List the checks in order, naming the tool for each.',
        solution: `# 1. Is it real growth or allocator behaviour? Sample RSS over hours; compare with gc counts.
# 2. What grew? tracemalloc snapshots at two points, compare_to("lineno").
# 3. Any cycles? gc.get_count()/gc.collect() and see whether RSS drops.
# 4. Any unbounded containers? Audit caches, registries, task lists for a size limit.
# 5. Any retention? Check globals and closures holding payloads; check exception lists.`,
        note: 'Each check rules out a class of cause; the tracemalloc diff usually ends the investigation.',
      },
    ],
    interviewQuestions: [
      'How does CPython free memory, and where does reference counting fail?',
      'What do the three GC generations mean in practice?',
      'What are the common causes of memory growth in a Python service?',
      'How would you prove a suspected memory leak?',
    ],
    sources: [SRC.pyGc, SRC.pyModel],
  },
];
