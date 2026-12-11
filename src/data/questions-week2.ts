import type { Question } from '../types';
import { SRC } from './curriculum';

const TY = [SRC.pep484.url, SRC.pydantic.url];
const IM = [SRC.pyTut.url, SRC.pyVenv.url];
const PT = [SRC.pytest.url];
const DB = [SRC.pyPdb.url, SRC.pyProfile.url, SRC.pyLogging.url];
const EN = [SRC.pyVenv.url];
const MEM = [SRC.pyGc.url, SRC.pyModel.url];

export const week2Questions: Question[] = [
  // ---- a6 typing and validation ----
  {
    id: 'q-a6-1', topicId: 'a6-typing', kind: 'mcq', difficulty: 1,
    prompt: 'What happens at runtime if a function annotated `def add(a: int, b: int) -> int` is called with `add("1", "2")`?',
    choices: [
      { id: 'a', text: 'A TypeError is raised before the body runs' },
      { id: 'b', text: 'The body runs; the annotations are not enforced' },
      { id: 'c', text: 'The arguments are converted to int automatically' },
      { id: 'd', text: 'The function returns a warning instead of a result' },
    ],
    correct: ['b'],
    explanation: 'Annotations are stored in `__annotations__` and are not enforced by the interpreter. Here the body would concatenate the two strings and return "12", which the annotation claims is an int. Type checkers catch this statically; runtime validation needs an explicit check.',
    misconception: 'Believing type hints validate input at runtime.',
    hints: ['Where are annotations stored?', 'Does the interpreter check them before the call?'],
    sources: TY,
  },
  {
    id: 'q-a6-2', topicId: 'a6-typing', kind: 'find-bug', difficulty: 2,
    prompt: 'A request with `{"max_tokens": "lots"}` reaches the provider client and crashes deep in the stack with a TypeError. Where is the missing check?',
    choices: [
      { id: 'a', text: 'At the API boundary, validating the body into a typed model before the handler runs' },
      { id: 'b', text: 'Inside the provider client, converting the value with int()' },
      { id: 'c', text: 'In the type annotation, which should have rejected the string' },
    ],
    correct: ['a'],
    explanation: 'External input is untyped until something validates it. A Pydantic model at the boundary rejects the payload with a 422 and a field-level message, instead of letting a bad value travel into the provider client.',
    misconception: 'Expecting annotations to reject the payload, or patching the symptom inside the client.',
    hints: ['Where does untrusted data enter the process?', 'Which layer should reject it?'],
    sources: TY,
  },
  {
    id: 'q-a6-3', topicId: 'a6-typing', kind: 'mcq', difficulty: 2,
    prompt: 'In Pydantic v2, what is the default mode of `@field_validator("name")`?',
    choices: [
      { id: 'a', text: 'after - it receives the validated and coerced value' },
      { id: 'b', text: 'before - it receives the raw input' },
      { id: 'c', text: 'wrap - it controls the validation call itself' },
    ],
    correct: ['a'],
    explanation: 'The decorator defaults to `mode="after"`, so the value has already been validated and coerced to the declared type. `mode="before"` sees raw input, which is what you want when the coercion itself needs to change.',
    misconception: 'Assuming validators always see raw input.',
    hints: ['Which mode sees a coerced value?', 'Which mode would you use to transform input before type validation?'],
    sources: TY,
  },
  {
    id: 'q-a6-4', topicId: 'a6-typing', kind: 'scenario', difficulty: 3,
    prompt: 'You need to reject an inference request when the prompt is blank, when `max_tokens` is outside 1..4096, and when `max_tokens` exceeds the model context limit. Which checks go where?',
    modelAnswer: 'Blank prompt and the max_tokens range are single-field constraints, so they belong on the fields (`Field(min_length=1)` plus a validator that rejects whitespace-only strings, and `Field(ge=1, le=4096)`). The context-limit rule spans two fields, so it belongs in a model validator with `mode="after"`. All of it stays in the request model at the transport boundary, and business rules that need external state belong in the service layer.',
    rubric: ['Separates field constraints from cross-field rules', 'Names model_validator for the cross-field case', 'Keeps validation at the boundary'],
    explanation: 'Constraints that one field can express stay on the field; rules that need two fields go in a model validator; rules that need a database or a provider lookup belong in the service.',
    hints: ['Which rule involves two fields?', 'Which validator type runs on the whole model?'],
    sources: TY,
  },

  // ---- a7 imports and layout ----
  {
    id: 'q-a7-1', topicId: 'a7-imports', kind: 'mcq', difficulty: 1,
    prompt: 'A module is imported by three other modules. How many times does its top-level code run in one process?',
    choices: [
      { id: 'a', text: 'Once; the module object is cached in sys.modules' },
      { id: 'b', text: 'Three times, once per import' },
      { id: 'c', text: 'Once per thread' },
      { id: 'd', text: 'Never, until a name from it is used' },
    ],
    correct: ['a'],
    explanation: 'The first import executes the module and stores the resulting module object in `sys.modules`. Later imports return the cached object, so module-level code runs once per process.',
    misconception: 'Expecting module-level setup to run per import site.',
    hints: ['Where are imported modules cached?', 'What does `sys.modules` hold?'],
    sources: IM,
  },
  {
    id: 'q-a7-2', topicId: 'a7-imports', kind: 'find-bug', difficulty: 2,
    prompt: 'After adding a file called `logging.py` to the project root, third-party libraries start failing with AttributeError on logging functions. Why?',
    choices: [
      { id: 'a', text: 'The local file shadows the standard library module on sys.path' },
      { id: 'b', text: 'The logging module cannot be imported twice' },
      { id: 'c', text: 'Python requires logging to be installed separately' },
    ],
    correct: ['a'],
    explanation: 'The script directory is earlier on `sys.path` than the standard library, so `import logging` resolves to the local file. Every library expecting the stdlib module then gets the wrong object. Rename the file.',
    misconception: 'Assuming the standard library always wins.',
    hints: ['What is the search order in sys.path?', 'How can you prove which file was imported?'],
    sources: IM,
  },
  {
    id: 'q-a7-3', topicId: 'a7-imports', kind: 'scenario', difficulty: 2,
    prompt: 'Two modules import each other at the top and one fails with "cannot import name". Describe the fix you would make first and why.',
    modelAnswer: 'Move the shared types into a third module that both import, so dependencies point one way. A function-level import is a fallback that hides the cycle rather than removing it. Importing the module instead of a name from it also avoids the partially-initialised module problem.',
    rubric: ['Proposes moving shared types to a lower module', 'Explains why a local import is only a workaround', 'Mentions partially initialised modules'],
    explanation: 'A cycle means one module is imported while it is still executing, so names defined later do not exist yet. Removing the cycle is the durable fix.',
    hints: ['Which direction should dependencies flow?', 'What state is a module in during a circular import?'],
    sources: IM,
  },

  // ---- a8 pytest ----
  {
    id: 'q-a8-1', topicId: 'a8-pytest', kind: 'mcq', difficulty: 1,
    prompt: 'What is the default scope of a pytest fixture?',
    choices: [
      { id: 'a', text: 'function - a new value per test' },
      { id: 'b', text: 'module - one value per file' },
      { id: 'c', text: 'session - one value per run' },
      { id: 'd', text: 'class - one value per class' },
    ],
    correct: ['a'],
    explanation: 'Fixtures default to function scope, so each test gets a fresh value. Wider scopes (class, module, package, session) are faster but share state between tests.',
    misconception: 'Assuming fixtures are created once per session by default.',
    hints: ['Which scope gives the strongest isolation?', 'Which scope trades isolation for speed?'],
    sources: PT,
  },
  {
    id: 'q-a8-2', topicId: 'a8-pytest', kind: 'find-bug', difficulty: 2,
    prompt: 'Both tests pass alone, but the second fails when the suite runs. What is the cause?',
    code: `@pytest.fixture(scope="session")
def store():
    return {"items": []}

def test_add(store):
    store["items"].append(1)
    assert store["items"] == [1]

def test_empty(store):
    assert store["items"] == []`,
    choices: [
      { id: 'a', text: 'The session-scoped fixture is shared, so the first test mutates state the second one expects to be empty' },
      { id: 'b', text: 'pytest runs tests in a random order' },
      { id: 'c', text: 'Dicts cannot be used in fixtures' },
    ],
    correct: ['a'],
    explanation: 'A session-scoped fixture is created once and reused. Because the dict is mutable, the first test leaves data behind. Use function scope, or reset the state in the fixture teardown.',
    misconception: 'Blaming test order rather than shared mutable state.',
    hints: ['How many times is a session fixture created?', 'Does any test change the fixture value?'],
    sources: PT,
  },
  {
    id: 'q-a8-3', topicId: 'a8-pytest', kind: 'multi', difficulty: 2,
    prompt: 'Which of these are good candidates to replace with a mock or fake in a test?',
    choices: [
      { id: 'a', text: 'An outbound HTTP call to a provider API' },
      { id: 'b', text: 'The current time' },
      { id: 'c', text: 'The function you are testing' },
      { id: 'd', text: 'Random number generation used for retry jitter' },
    ],
    correct: ['a', 'b', 'd'],
    explanation: 'Mock or control what you do not control: the network, the clock, randomness. Mocking the function under test means the test asserts that a mock was called, not that the behaviour is correct.',
    misconception: 'Mocking everything for isolation, including the unit itself.',
    hints: ['Which items are external to your code?', 'What does a test prove if the unit is mocked?'],
    sources: PT,
  },
  {
    id: 'q-a8-4', topicId: 'a8-pytest', kind: 'short-code', difficulty: 2,
    prompt: 'Write a parametrised pytest test for a function `clamp(value, low, high)` covering below range, at the low boundary, inside, at the high boundary, and above range.',
    modelAnswer: `import pytest

def clamp(value, low, high):
    return max(low, min(value, high))

@pytest.mark.parametrize("value,expected", [
    (-1, 0), (0, 0), (5, 5), (10, 10), (11, 10),
])
def test_clamp(value, expected):
    assert clamp(value, 0, 10) == expected`,
    rubric: ['Uses pytest.mark.parametrize', 'Covers both boundaries and one value on each side', 'Each row is independent'],
    explanation: 'Boundary cases are where clamping bugs live, and parametrisation reports each one separately.',
    hints: ['Which values are most likely to break a clamp?', 'How does pytest run one body against a table?'],
    sources: PT,
  },

  // ---- a9 debugging and profiling ----
  {
    id: 'q-a9-1', topicId: 'a9-debug', kind: 'mcq', difficulty: 2,
    prompt: 'In `python -m cProfile -s cumtime app.py` output, what does `cumtime` measure?',
    choices: [
      { id: 'a', text: 'Time spent in the function including the functions it calls' },
      { id: 'b', text: 'Time spent only inside the function body, excluding callees' },
      { id: 'c', text: 'Number of calls multiplied by the average time' },
      { id: 'd', text: 'Time spent waiting on I/O only' },
    ],
    correct: ['a'],
    explanation: '`cumtime` includes callees, so it finds the expensive path; `tottime` excludes callees, so it shows whether the cost is local. Read cumtime first, then tottime.',
    misconception: 'Confusing cumtime with tottime and concluding the wrong function is slow.',
    hints: ['Which column includes time in called functions?', 'Which column shows local cost?'],
    sources: DB,
  },
  {
    id: 'q-a9-2', topicId: 'a9-debug', kind: 'scenario', difficulty: 3,
    prompt: 'A bug appears only in production for one tenant. Describe your steps and the tool you use at each step.',
    modelAnswer: 'Reproduce locally with that tenant\'s payload. Localise by filtering logs on the request id and tenant id and comparing with a working tenant. Inspect the deciding value with a breakpoint locally or a temporary log in the deployed build. Confirm by writing a failing test with that data, fix, and keep the test. Verify with the suite plus the metric or alert that fired.',
    rubric: ['Starts with reproduction', 'Uses logs to localise before changing code', 'Ends with a regression test'],
    explanation: 'Each step narrows the search space, and the fix ends with a test that prevents the same regression.',
    hints: ['What do you need before you can fix it?', 'How do you make the bug permanent fixed?'],
    sources: DB,
  },
  {
    id: 'q-a9-3', topicId: 'a9-debug', kind: 'mcq', difficulty: 1,
    prompt: 'In a pdb session, which command prints the current call stack?',
    choices: [
      { id: 'a', text: 'w' },
      { id: 'b', text: 'p' },
      { id: 'c', text: 'n' },
      { id: 'd', text: 'c' },
    ],
    correct: ['a'],
    explanation: '`w` (where) prints the stack with the current frame marked. `p` prints an expression, `n` runs the next line, `c` continues.',
    misconception: 'Reaching for print statements when the stack already answers where the failure came from.',
    hints: ['Which command means "where"?', 'Which command continues execution?'],
    sources: DB,
  },
  {
    id: 'q-a9-4', topicId: 'a9-debug', kind: 'tradeoff', difficulty: 2,
    prompt: 'When is a debugger the wrong tool, and what do you use instead?',
    modelAnswer: 'A debugger needs a reproducible local process. For a running service, a race condition, or an intermittent failure you cannot pause, structured logging with correlation ids and tracing is the right tool, because it captures what happened across processes. For performance questions the tool is a profiler, and for memory growth it is allocation tracing.',
    rubric: ['Names the reproducibility requirement of a debugger', 'Picks logs or traces for distributed and intermittent problems', 'Mentions profiler and allocation tracing for their domains'],
    explanation: 'Tool choice follows the symptom: wrong value at a known place, unknown path through a service, slow, or growing.',
    hints: ['Can you pause a production request?', 'Which tool shows a path across services?'],
    sources: DB,
  },

  // ---- a10 environments and packaging ----
  {
    id: 'q-a10-1', topicId: 'a10-env', kind: 'mcq', difficulty: 1,
    prompt: 'What does a virtual environment isolate?',
    choices: [
      { id: 'a', text: 'Python packages installed for a project' },
      { id: 'b', text: 'The operating system libraries and kernel' },
      { id: 'c', text: 'CPU and memory usage' },
      { id: 'd', text: 'Network access' },
    ],
    correct: ['a'],
    explanation: 'A venv gives a project its own site-packages and interpreter entry points. It does not isolate the OS, system libraries or the Python version itself; that is what a container adds.',
    misconception: 'Treating a venv as a security or OS-level boundary.',
    hints: ['What does site-packages hold?', 'What does a container add that a venv does not?'],
    sources: EN,
  },
  {
    id: 'q-a10-2', topicId: 'a10-env', kind: 'scenario', difficulty: 2,
    prompt: 'A dependency is definitely installed but `ModuleNotFoundError` keeps appearing. What do you check, in order?',
    modelAnswer: 'First, which interpreter is running (`sys.executable`) and which prefix (`sys.prefix`), because the venv may not be active. Second, which pip installed it (`pip -V`), since the package may be in a different environment. Third, whether a local file shadows the package name (`import x; print(x.__file__)`).',
    rubric: ['Checks the active interpreter first', 'Checks pip path or prefix', 'Checks for a shadowing local module'],
    explanation: 'All three causes are visible by printing which interpreter, which pip and which resolved file were used.',
    hints: ['Which interpreter is active?', 'Is something shadowing the name?'],
    sources: EN,
  },
  {
    id: 'q-a10-3', topicId: 'a10-env', kind: 'explain', difficulty: 2,
    prompt: 'What does a lock file add over a requirements list with version ranges?',
    modelAnswer: 'A lock file records the exact resolved versions of direct and transitive dependencies, usually with hashes. A range list lets the resolver pick different versions on different days, so two installs of the same project can produce different trees. The lock makes installs reproducible and makes dependency changes a reviewable diff.',
    rubric: ['Mentions transitive dependencies', 'Mentions reproducibility over time', 'Mentions that updates become explicit'],
    explanation: 'Reproducibility is the point: the same lock should install the same tree on any machine.',
    hints: ['Who resolves transitive versions?', 'What changes between two installs a month apart?'],
    sources: EN,
  },

  // ---- a11 memory and GC ----
  {
    id: 'q-a11-1', topicId: 'a11-memory', kind: 'mcq', difficulty: 2,
    prompt: 'Which objects does reference counting fail to reclaim on its own?',
    choices: [
      { id: 'a', text: 'Objects in reference cycles' },
      { id: 'b', text: 'Large lists' },
      { id: 'c', text: 'Objects created in threads' },
      { id: 'd', text: 'Strings longer than 1 MB' },
    ],
    correct: ['a'],
    explanation: 'Two objects that reference each other keep each other\'s count at one, even when nothing else refers to them. The cycle collector finds and frees those groups.',
    misconception: 'Assuming reference counting alone frees all unreachable objects.',
    hints: ['What keeps a count above zero?', 'Which module finds cycles?'],
    sources: MEM,
  },
  {
    id: 'q-a11-2', topicId: 'a11-memory', kind: 'find-bug', difficulty: 2,
    prompt: 'A service\'s memory grows steadily with the number of distinct prompts it has seen. What is the most likely cause?',
    choices: [
      { id: 'a', text: 'A response cache keyed by prompt with no size limit or eviction' },
      { id: 'b', text: 'Reference counting failing under load' },
      { id: 'c', text: 'The garbage collector being disabled by default' },
    ],
    correct: ['a'],
    explanation: 'Growth proportional to distinct inputs points at an unbounded keyed structure: a cache, a registry or a dict of per-request state. Bound it with a maximum size and eviction.',
    misconception: 'Blaming the collector instead of looking for unbounded retention.',
    hints: ['What is proportional to distinct prompts?', 'What does an unbounded cache do?'],
    sources: MEM,
  },
  {
    id: 'q-a11-3', topicId: 'a11-memory', kind: 'explain', difficulty: 2,
    prompt: 'Explain the three GC generations and why they exist.',
    modelAnswer: 'New objects are placed in the youngest generation. When a collection runs, objects that survive are promoted to the next older generation. The collector scans the youngest generation most often, because most objects die young, and older generations rarely. That keeps collection work proportional to allocation rate rather than to total heap size.',
    rubric: ['Names the three generations and promotion', 'Explains the young-objects-die-young assumption', 'Explains the performance motivation'],
    explanation: 'Generations are a bet on object lifetime distribution: scanning everything on every collection would be far more expensive.',
    hints: ['Where do new objects start?', 'What happens to survivors?'],
    sources: MEM,
  },
  {
    id: 'q-a11-4', topicId: 'a11-memory', kind: 'scenario', difficulty: 3,
    prompt: 'A worker grows 40 MB per hour under steady load. What is your investigation order?',
    modelAnswer: 'Confirm the growth is real by sampling RSS over hours. Use tracemalloc snapshots at two points and compare by line to find what grew. Check whether cycles are involved by looking at gc counts and whether a forced collect returns memory. Audit unbounded containers (caches, registries, task lists). Check for retention through globals, closures or stored exceptions. Fix the retention and add a soak test with an assertion on a bound.',
    rubric: ['Measures before changing anything', 'Uses an allocation diff to locate the growth', 'Checks unbounded containers and retention', 'Ends with a test that guards the bound'],
    explanation: 'The order moves from confirming the symptom to locating the allocation site to removing the retention.',
    hints: ['What tool names the line that grew?', 'What structure grows with traffic?'],
    sources: MEM,
  },
  // ---- scenario questions added so level 5 evidence is earnable ----
  {
    id: 'q-a8-5', topicId: 'a8-pytest', kind: 'scenario', difficulty: 3,
    prompt: 'Every test in a file passes when run alone, and three of them fail in the full run. The file keeps a module-level dict that tests add entries to. Diagnose it, give the fix, and say how you prove the order no longer matters.',
    modelAnswer: 'Module-level mutable state is shared by every test in the file, so a test that reads it depends on whichever tests ran before it. Fix it by moving that state into a fixture with function scope, which builds a fresh object per test, or by an autouse fixture that resets it before each test. Keep session scope only for setup that is expensive and read-only. Prove it by running the file in reverse or random order (pytest-randomly or -p no:randomly with a shuffled collection) and by running each test alone.',
    rubric: ['Names shared module state as the cause', 'Moves the state into a function-scoped fixture', 'Proves independence by changing the run order'],
    explanation: 'A test that depends on what ran before it is not a test of the code, it is a test of the order. Fresh state per test, with the widest scope reserved for immutable setup, is what makes the order irrelevant.',
    hints: ['What does a module-level dict share between tests?', 'Which fixture scope gives a fresh object per test?'],
    sources: PT,
  },
  {
    id: 'q-a8-6', topicId: 'a8-pytest', kind: 'scenario', difficulty: 3,
    prompt: 'A test reads an environment variable that an earlier test set with os.environ. It fails when run alone and passes in the suite. Fix it and explain the fixture scope you choose.',
    modelAnswer: 'The test has a hidden dependency on a previous test\'s side effect: os.environ is process-wide and the earlier test never restored it. Fix it by setting the variable inside the test with monkeypatch.setenv, which pytest undoes after the test, or with a function-scoped fixture that does the same. Function scope is the right choice because the value must be applied per test and must not leak; session scope is only for values that never change and are expensive to build. Confirm by running the test alone and by running the file in a different order.',
    rubric: ['Identifies the order dependency through os.environ', 'Uses monkeypatch.setenv or a function-scoped fixture', 'Explains why not session scope'],
    explanation: 'Environment variables are process state, so a test that sets one without cleanup changes the world for everything after it. monkeypatch exists to make those edits per-test and reversible.',
    hints: ['Who restores the variable after the first test?', 'What does monkeypatch do at teardown?'],
    sources: PT,
  },
];
