import type { Question } from '../types';
import { SRC } from './curriculum';

const PY = [SRC.pyModel.url, SRC.pyTut.url];
const PYF = [SRC.pyFunc.url, SRC.pep255.url];
const PYC = [SRC.pyCompound.url, SRC.pep343.url, SRC.pyExc.url];

export const week1Questions: Question[] = [
  // ---- a1 objects, references, mutability ----
  {
    id: 'q-a1-1', topicId: 'a1-objects', kind: 'predict-output', difficulty: 1,
    prompt: 'What does this print?',
    code: `a = [1, 2]
b = a
b.append(3)
print(a)`,
    choices: [
      { id: 'a', text: '[1, 2]' },
      { id: 'b', text: '[1, 2, 3]' },
      { id: 'c', text: 'It raises an error' },
    ],
    correct: ['b'],
    explanation: 'Assignment binds a second name to the same list object. `b.append(3)` mutates that one object, so `a` shows the change too. Only a copy (`b = a[:]`) would leave `a` unchanged.',
    misconception: 'Treating `b = a` as a copy. In Python it is a second reference to the same object.',
    hints: ['Ask how many list objects exist after line 2.', 'Assignment never copies the value.'],
    sources: PY,
  },
  {
    id: 'q-a1-2', topicId: 'a1-objects', kind: 'find-bug', difficulty: 2,
    prompt: 'Callers report that each new call returns the previous results plus the new one. What is the bug?',
    code: `def record(event, history=[]):
    history.append(event)
    return history`,
    choices: [
      { id: 'a', text: 'The list is not copied on return' },
      { id: 'b', text: 'The default argument is created once and shared across calls' },
      { id: 'c', text: '`append` returns None' },
    ],
    correct: ['b'],
    explanation: 'Default values are evaluated once, when the function object is created. Every call that omits `history` appends to the same list, which lives on the function object.',
    misconception: 'Assuming defaults are re-evaluated per call, like a local variable initialiser.',
    hints: ['Where does the default value live?', 'Try calling the function twice without passing the argument.'],
    sources: PY,
  },
  {
    id: 'q-a1-3', topicId: 'a1-objects', kind: 'multi', difficulty: 2,
    prompt: 'Which statements are correct about `is` and `==`?',
    choices: [
      { id: 'a', text: '`==` compares values by calling `__eq__`' },
      { id: 'b', text: '`is` compares object identity' },
      { id: 'c', text: '`is` is the recommended way to compare two strings' },
      { id: 'd', text: '`is None` is the recommended check for None' },
    ],
    correct: ['a', 'b', 'd'],
    explanation: '`==` asks whether values are equal and `is` asks whether two names refer to the same object. Identity is the right test for singletons such as None. String interning can make `is` appear to work for strings, but that is an implementation detail, not a guarantee.',
    misconception: 'Concluding from a quick test that `is` works for small integers or short strings; that behaviour comes from interning, not from equality.',
    hints: ['Which operator calls `__eq__`?', 'What is the only safe everyday use of `is`?'],
    sources: PY,
  },
  {
    id: 'q-a1-4', topicId: 'a1-objects', kind: 'explain', difficulty: 2,
    prompt: 'Explain why a tuple that contains a list cannot be used as a dictionary key, even though a tuple is immutable.',
    modelAnswer: 'A dict key must be hashable. A tuple is hashable only if every element is hashable, because its hash is computed from its elements. A list is mutable and therefore unhashable, so the containing tuple is unhashable too. Tuple immutability is shallow: the tuple cannot be rebound to different elements, but an element that is itself mutable can still change, which would change the tuple\'s effective value.',
    rubric: ['Mentions hashability, not immutability, as the real requirement', 'Explains that tuple hashing depends on its elements', 'Notes that tuple immutability is shallow'],
    explanation: 'Hashing requires a value that cannot change while it is used as a key. A tuple of hashable elements satisfies that; a tuple containing a list does not.',
    hints: ['What does a dict require of a key?', 'How is a tuple\'s hash computed?'],
    sources: PY,
  },

  // ---- a2 collections ----
  {
    id: 'q-a2-1', topicId: 'a2-collections', kind: 'mcq', difficulty: 1,
    prompt: 'You need repeated membership tests over 100,000 ids inside a request. Which container gives the best average cost per test?',
    choices: [
      { id: 'a', text: 'list' },
      { id: 'b', text: 'tuple' },
      { id: 'c', text: 'set' },
      { id: 'd', text: 'deque' },
    ],
    correct: ['c'],
    explanation: 'Set membership is O(1) on average because it hashes the value and looks it up directly. List and tuple membership is O(n), so 100,000 ids makes each test a scan.',
    misconception: 'Assuming tuples are faster because they are immutable; immutability does not make membership constant time.',
    hints: ['Which containers are hash based?', 'What is the cost of `x in some_list`?'],
    sources: PY,
  },
  {
    id: 'q-a2-2', topicId: 'a2-collections', kind: 'predict-output', difficulty: 2,
    prompt: 'What happens when this runs?',
    code: `counts = {"a": 1, "b": 0}
for key in counts:
    if counts[key] == 0:
        del counts[key]
print(counts)`,
    choices: [
      { id: 'a', text: 'Prints {"a": 1}' },
      { id: 'b', text: 'Raises RuntimeError: dictionary changed size during iteration' },
      { id: 'c', text: 'Prints {"a": 1, "b": 0}' },
    ],
    correct: ['b'],
    explanation: 'Changing a dict\'s size while iterating its view is not allowed, so Python raises a RuntimeError. Iterating over `list(counts)` or a copy of the items avoids it.',
    misconception: 'Expecting the loop to skip the deleted key silently; that is list behaviour, not dict behaviour.',
    hints: ['Does the loop body change the dict size?', 'What does the dict iterator assume about size?'],
    sources: PY,
  },
  {
    id: 'q-a2-3', topicId: 'a2-collections', kind: 'scenario', difficulty: 3,
    prompt: 'An endpoint takes 900 ms and a profile shows most time inside a loop that calls `if user_id in allowed_ids` where `allowed_ids` is a list of 30,000 entries. What change do you make, and what do you verify afterwards?',
    modelAnswer: 'Convert `allowed_ids` to a set once per request (or cache it at startup if it is static) so each membership test is O(1) average instead of a scan. Verify with the profiler that the hot function is gone from the top of the profile, and add a test that the endpoint returns the same results for allowed and disallowed ids. If the list is static, build the set once at startup instead of per request.',
    rubric: ['Changes the container to a set or dict', 'Explains the O(n) to O(1) change', 'Verifies with a measurement, not a guess'],
    explanation: 'List membership inside a loop is the classic quadratic pattern. A set changes the per-check cost from a scan to a hash lookup; measuring after the change confirms the fix.',
    hints: ['What is the complexity of `in` for a list?', 'How do you prove the fix worked?'],
    sources: PY,
  },

  // ---- a3 functions, closures, decorators ----
  {
    id: 'q-a3-1', topicId: 'a3-functions', kind: 'predict-output', difficulty: 2,
    prompt: 'What does this print?',
    code: `funcs = [lambda: i for i in range(3)]
print([f() for f in funcs])`,
    choices: [
      { id: 'a', text: '[0, 1, 2]' },
      { id: 'b', text: '[2, 2, 2]' },
      { id: 'c', text: '[3, 3, 3]' },
    ],
    correct: ['b'],
    explanation: 'Closures capture the variable, not its value at definition time. All three lambdas look up the same `i`, which is 2 when the loop ends. `lambda i=i: i` binds the value at creation.',
    misconception: 'Assuming each lambda captures the current value of `i`.',
    hints: ['When is `i` read: at definition or at call?', 'What is the last value of `i` in the loop?'],
    sources: PYF,
  },
  {
    id: 'q-a3-2', topicId: 'a3-functions', kind: 'mcq', difficulty: 1,
    prompt: 'What does the syntax `@decorate` directly above `def handler(): ...` do?',
    choices: [
      { id: 'a', text: 'Calls `decorate(handler)` and rebinds `handler` to the result' },
      { id: 'b', text: 'Registers `handler` in a global decorator list' },
      { id: 'c', text: 'Wraps the function body so it runs in a new thread' },
      { id: 'd', text: 'Marks the function for the type checker only' },
    ],
    correct: ['a'],
    explanation: 'Decorator syntax is sugar for `handler = decorate(handler)`. Whatever the decorator returns becomes the name bound in that scope, which is why a wrapper function usually replaces the original.',
    misconception: 'Thinking decorators are metadata; they replace the function object.',
    hints: ['What is the desugared form of `@decorate`?', 'What does the decorator return?'],
    sources: PYF,
  },
  {
    id: 'q-a3-3', topicId: 'a3-functions', kind: 'find-bug', difficulty: 2,
    prompt: 'Tracebacks and logs all report `wrapper` instead of the real function name. What is missing?',
    code: `def timed(fn):
    def wrapper(*args, **kwargs):
        return fn(*args, **kwargs)
    return wrapper`,
    choices: [
      { id: 'a', text: '`functools.wraps(fn)` on `wrapper`' },
      { id: 'b', text: 'A `return` statement in `wrapper`' },
      { id: 'c', text: '`*args` should be `args`' },
    ],
    correct: ['a'],
    explanation: 'Without `functools.wraps`, the returned function carries the wrapper\'s own `__name__`, `__doc__` and signature. `@functools.wraps(fn)` copies that metadata onto the wrapper.',
    misconception: 'Believing the wrapper keeps the original name automatically.',
    hints: ['Which attribute does a traceback print?', 'Which standard decorator copies function metadata?'],
    sources: PYF,
  },
  {
    id: 'q-a3-4', topicId: 'a3-functions', kind: 'explain', difficulty: 2,
    prompt: 'Explain what a closure is and one place where it causes a subtle bug.',
    modelAnswer: 'A closure is a nested function that references a variable from its enclosing scope; the variable stays alive after the outer function returns. The subtle bug is late binding: a closure captures the variable itself, so lambdas created in a loop all see the final value. The fix is to bind the value at creation with a default argument or functools.partial.',
    rubric: ['Defines a closure as a function plus its enclosing scope', 'Names late binding as the classic bug', 'Gives a concrete fix'],
    explanation: 'Closures are how decorators and factories keep per-instance state without a class; late binding is the price of capturing variables rather than values.',
    hints: ['What does the inner function keep alive?', 'What happens to loop variables after the loop?'],
    sources: PYF,
  },

  // ---- a4 iterators and generators ----
  {
    id: 'q-a4-1', topicId: 'a4-iterators', kind: 'predict-output', difficulty: 1,
    prompt: 'What does this print?',
    code: `gen = (x for x in range(3))
print(list(gen))
print(list(gen))`,
    choices: [
      { id: 'a', text: '[0, 1, 2] then [0, 1, 2]' },
      { id: 'b', text: '[0, 1, 2] then []' },
      { id: 'c', text: 'Raises an error on the second call' },
    ],
    correct: ['b'],
    explanation: 'A generator is a single-pass iterator. After the first `list()` consumes it, the generator is exhausted and yields nothing more. Materialise into a list if you need multiple passes.',
    misconception: 'Treating a generator like a reusable collection.',
    hints: ['How many times can a generator produce its values?', 'What does `list()` do to the iterator?'],
    sources: PYF,
  },
  {
    id: 'q-a4-2', topicId: 'a4-iterators', kind: 'mcq', difficulty: 1,
    prompt: 'Which method must an iterator implement to work in a `for` loop?',
    choices: [
      { id: 'a', text: '`__next__`, raising StopIteration when exhausted' },
      { id: 'b', text: '`__len__`' },
      { id: 'c', text: '`__getitem__`' },
      { id: 'd', text: '`__call__`' },
    ],
    correct: ['a'],
    explanation: 'A `for` loop calls `iter()` to get an iterator, then `next()` repeatedly until `StopIteration`. An iterator implements `__next__`; an iterable implements `__iter__` and returns one.',
    misconception: 'Confusing iterable and iterator; a list is iterable but is not its own iterator.',
    hints: ['What exception ends a for loop?', 'Which method does `next()` call?'],
    sources: PYF,
  },
  {
    id: 'q-a4-3', topicId: 'a4-iterators', kind: 'find-bug', difficulty: 2,
    prompt: 'This raises `TypeError: object of type generator has no len()`. What is the right fix?',
    code: `def rows(path):
    with open(path) as fh:
        for line in fh:
            yield line.strip()

data = rows("big.csv")
print(len(data))`,
    choices: [
      { id: 'a', text: 'Wrap it in `list()` before `len()`' },
      { id: 'b', text: 'Add `__len__` to the generator' },
      { id: 'c', text: 'Count while streaming instead of materialising' },
    ],
    correct: ['c'],
    explanation: 'Generators have no length. Materialising defeats the reason for streaming, so count in one pass with `sum(1 for _ in rows(path))`, or return a count from the function if that is the real goal. Option (a) works but loads the whole file into memory.',
    misconception: 'Reaching for `list()` by default; that discards the memory benefit and may not fit in memory.',
    hints: ['What is the point of a generator here?', 'Can you count without storing?'],
    sources: PYF,
  },
  {
    id: 'q-a4-4', topicId: 'a4-iterators', kind: 'tradeoff', difficulty: 3,
    prompt: 'When would you choose a list comprehension over a generator expression, and when the reverse?',
    modelAnswer: 'Use a generator expression when the consumer streams and memory matters: large files, paged API results, pipelines where the consumer may stop early. Use a list comprehension when you need the values more than once, need `len()` or indexing, or the data is small enough that materialising is cheaper than the laziness overhead. State the memory trade-off explicitly.',
    rubric: ['Names the single-pass constraint of generators', 'Names memory as the main reason for laziness', 'Mentions needing length or repeated access'],
    explanation: 'The decision is about how many passes the consumer needs and how large the data is, not about which syntax looks cleaner.',
    hints: ['How many times will the consumer iterate?', 'What does materialising cost in memory?'],
    sources: PYF,
  },

  // ---- a5 context managers and exceptions ----
  {
    id: 'q-a5-1', topicId: 'a5-context', kind: 'mcq', difficulty: 2,
    prompt: 'Inside a `with` block, the body raises an exception. What happens?',
    choices: [
      { id: 'a', text: '`__exit__` is called with the exception details, and the exception propagates unless `__exit__` returns True' },
      { id: 'b', text: '`__exit__` is not called at all' },
      { id: 'c', text: 'The exception is always suppressed' },
      { id: 'd', text: '`__enter__` runs again' },
    ],
    correct: ['a'],
    explanation: '`__exit__` always runs. It receives the exception type, value and traceback, and returning a truthy value suppresses the exception. Returning None or False lets it propagate, which is the normal case.',
    misconception: 'Thinking exceptions skip cleanup; that is exactly what `with` exists to prevent.',
    hints: ['What arguments does `__exit__` receive?', 'What does a truthy return from `__exit__` mean?'],
    sources: PYC,
  },
  {
    id: 'q-a5-2', topicId: 'a5-context', kind: 'find-bug', difficulty: 3,
    prompt: 'When the block raises, the lock is never released. Why?',
    code: `from contextlib import contextmanager

@contextmanager
def locked(lock):
    lock.acquire()
    yield
    lock.release()`,
    choices: [
      { id: 'a', text: 'The release must be in a `finally` block, because the exception is raised at the yield point' },
      { id: 'b', text: '`lock.acquire()` must be called after the yield' },
      { id: 'c', text: '`@contextmanager` cannot wrap locks' },
    ],
    correct: ['a'],
    explanation: 'With `@contextmanager`, an exception in the body is thrown into the generator at the `yield`. Without `try/finally`, the code after `yield` never runs, so the lock stays held and the next caller deadlocks.',
    misconception: 'Assuming the code after `yield` always executes.',
    hints: ['Where is the exception raised inside the generator?', 'Which construct guarantees cleanup?'],
    sources: PYC,
  },
  {
    id: 'q-a5-3', topicId: 'a5-context', kind: 'predict-output', difficulty: 2,
    prompt: 'What does this print?',
    code: `def f():
    try:
        raise ValueError("boom")
    finally:
        return "swallowed"

print(f())`,
    choices: [
      { id: 'a', text: 'Raises ValueError' },
      { id: 'b', text: 'swallowed' },
      { id: 'c', text: 'None' },
    ],
    correct: ['b'],
    explanation: 'A `return` inside `finally` discards the in-flight exception, so the function returns normally with "swallowed". This is why `return` in a `finally` block is considered a bug even when it appears to work.',
    misconception: 'Expecting the exception to win over the finally block.',
    hints: ['Which wins: a return in finally, or the raised exception?', 'Is a return in finally ever a good idea?'],
    sources: PYC,
  },
  {
    id: 'q-a5-4', topicId: 'a5-context', kind: 'explain', difficulty: 2,
    prompt: 'What is the difference between `raise NewError(...) from exc` and raising `NewError(...)` inside an `except` block?',
    modelAnswer: 'Both keep the original exception visible. `raise ... from exc` sets `__cause__` explicitly, which reads as "this failed because of that" and is shown as "The above exception was the direct cause". Raising inside an except block sets `__context__` implicitly, shown as "During handling of the above exception, another exception occurred". `from None` suppresses the display of the context entirely.',
    rubric: ['Names __cause__ versus __context__', 'Explains the difference in intent and display', 'Mentions from None'],
    explanation: 'The explicit chain documents intent, which matters when the new error is a domain error and the old one is an implementation detail.',
    hints: ['Which attribute does `from exc` set?', 'Which one is set automatically inside except?'],
    sources: PYC,
  },
  // ---- scenario questions added so level 5 evidence is earnable ----
  {
    id: 'q-a1-5', topicId: 'a1-objects', kind: 'scenario', difficulty: 3,
    prompt: 'A queue helper is written as `def enqueue(job, pending=[])` and appends to `pending` before returning it. In tests it looks fine, but in the service the second request gets the first request\'s jobs plus its own. Explain what is happening, give the fix, and say what you would add so it cannot come back.',
    modelAnswer: 'The default value `[]` is created once, when the `def` statement runs, and that one list object is reused on every call, so appends accumulate across requests. Fix it with a sentinel: `def enqueue(job, pending=None)` and `pending = [] if pending is None else pending`, or make the caller pass the list explicitly. To stop it coming back, add a test that calls the function twice with no argument and asserts the two results are independent, and enable a linter rule that flags mutable defaults (flake8-bugbear B006).',
    rubric: ['Names the shared default list object as the cause', 'Fixes it with a None sentinel or an explicit argument', 'Adds a two-call test or a linter rule that catches it'],
    explanation: 'Default arguments are evaluated once at function definition, not per call. A mutable default is therefore shared state between every call that omits the argument, which is why the symptom appears only in a long-running process and never in a single call.',
    hints: ['When is the default expression evaluated?', 'Is the second call handed the same list object?'],
    sources: PY,
  },
  {
    id: 'q-a1-6', topicId: 'a1-objects', kind: 'scenario', difficulty: 3,
    prompt: 'A config loader does `settings = DEFAULTS.copy()`, where `DEFAULTS` contains a nested list of allowed hosts. One tenant overrides the host list, and every other tenant starts seeing that override. Diagnose it, give the fix, and say what you check afterwards.',
    modelAnswer: '`dict.copy()` is shallow: the outer dict is new but the nested list is the same object, so a mutation through one tenant\'s settings is visible through every copy. Fix it by giving each tenant its own structure, either `copy.deepcopy(DEFAULTS)` or an explicit rebuild such as `{**DEFAULTS, "hosts": list(DEFAULTS["hosts"])}`. Where a value should never change, store it as an immutable type such as a tuple so mutation fails loudly instead of leaking. Afterwards, add a test that mutates one tenant\'s list and asserts the other tenant\'s list is unchanged, and check that the same pattern is not used for other nested defaults.',
    rubric: ['Identifies the shallow copy as the cause', 'Fixes it with deepcopy or an explicit per-tenant rebuild', 'Verifies with a test that mutates one copy and checks the other'],
    explanation: 'A shallow copy duplicates only the top level. Nested containers stay shared, so mutation through either reference is visible through both. The same trap applies to `list(outer)` and to slicing a list of lists.',
    hints: ['What does copy actually duplicate?', 'Is the nested list a new object after the copy?'],
    sources: PY,
  },
  {
    id: 'q-a3-5', topicId: 'a3-functions', kind: 'scenario', difficulty: 3,
    prompt: 'Your tracing decorator wraps every handler. Error reports and the generated API schema now show the handler as `wrapper`, and the docstrings are gone. Explain why, give the fix, and say how you confirm it.',
    modelAnswer: 'The decorator returns a new function object that knows nothing about the one it wraps, so `__name__`, `__doc__` and `__module__` come from the inner definition. Fix it with `functools.wraps(func)` on the inner function: it copies the wrapped metadata onto the wrapper and sets `__wrapped__`, which also lets `inspect.signature` see through the wrapper. Confirm by asserting `handler.__name__` and `handler.__doc__` in a test, and by checking that the schema and error report name the real handler again.',
    rubric: ['Explains that the wrapper is a new function object without the metadata', 'Uses functools.wraps on the inner function', 'Confirms with a test or the schema output'],
    explanation: 'Decorating replaces the function with whatever the decorator returns. Without `functools.wraps`, tooling that reads `__name__`, `__doc__` or the signature sees the wrapper, which breaks tracing labels, generated schemas and documentation.',
    hints: ['What does a decorator return?', 'Which attribute lets introspection look through a wrapper?'],
    sources: [SRC.functools.url, SRC.pyFunc.url],
  },
  {
    id: 'q-a3-6', topicId: 'a3-functions', kind: 'scenario', difficulty: 3,
    prompt: 'A route table is built in a loop: `for name in names: routes[name] = lambda: handle(name)`. Every route calls the last name. Explain why, give two fixes, and say how you prove it.',
    modelAnswer: 'The lambda closes over the variable `name`, not its value at definition time, and the loop finishes before any route is called, so every lambda reads the final value. Fix by binding the value at definition: `lambda name=name: handle(name)`, or `functools.partial(handle, name)`, or a factory function that takes `name` as an argument and returns the handler. Prove it by calling each route and asserting each one used its own name, which also catches the same bug if it returns later in another loop.',
    rubric: ['Names late binding of the loop variable', 'Gives a binding fix (default argument, partial or factory)', 'Proves it by calling each route'],
    explanation: 'Closures capture the variable itself, not the value it held when the closure was created. A loop variable is one variable reused each iteration, so all closures see its final value.',
    hints: ['Does the closure capture the name or its value?', 'When does the loop finish relative to the call?'],
    sources: PYF,
  },
  {
    id: 'q-a4-5', topicId: 'a4-iterators', kind: 'scenario', difficulty: 3,
    prompt: 'An endpoint builds a generator, streams it to the client while counting rows, then writes the same generator to a CSV export and gets an empty file. Diagnose it, give a fix that fits the memory budget, and say how you verify.',
    modelAnswer: 'A generator is a single-pass iterator: after the first consumer exhausts it, the second pass yields nothing because the underlying frame has finished. Pick the fix by memory: materialise to a list once when the data is small enough, use `itertools.tee` when both passes advance together and the buffered window stays small, or build the generator twice from a re-iterable source when the query is cheap. Verify by asserting both consumers see the same row count and that the peak memory stays inside the budget you set.',
    rubric: ['Explains single-pass exhaustion', 'Picks a fix that matches the memory budget', 'Verifies both passes agree on the row count'],
    explanation: 'Iterators carry position, not data. Once exhausted, a generator is done and there is no reset; `itertools.tee` only helps while the consumers stay close together, because it buffers the gap.',
    hints: ['What does an exhausted generator yield?', 'What does tee cost when one consumer lags?'],
    sources: [SRC.pyFunc.url, SRC.itertools.url],
  },
  {
    id: 'q-a4-6', topicId: 'a4-iterators', kind: 'scenario', difficulty: 3,
    prompt: 'A generator opens a database cursor, yields rows one at a time, and closes the cursor after the loop. When a client disconnects early, the connection pool reports leaked connections. Explain the mechanism and fix it.',
    modelAnswer: 'Abandoning a generator suspends its frame, so the code after the last `yield`, including the close, may never run; garbage collection eventually finalises it, but not on a schedule you can rely on. Fix it by making cleanup explicit and deterministic: hold the cursor in a `with` block inside the generator (or `contextlib.closing`), and have the consumer close the generator in a `finally` when it stops early, which raises `GeneratorExit` at the yield point and runs the `with` block. Verify with a pool counter that returns to its baseline after a disconnected request.',
    rubric: ['Explains the suspended frame and skipped cleanup', 'Makes cleanup explicit with a context manager plus close on early exit', 'Verifies with a pool or file-descriptor count'],
    explanation: 'A generator that owns a resource is a resource owner: the cleanup runs only when the generator is exhausted, closed, or garbage collected. Tying the cursor to a `with` block inside the generator and closing the generator on early exit makes the release immediate.',
    hints: ['What runs after the last yield?', 'What happens to the frame when the consumer stops?'],
    sources: [SRC.pyCompound.url, SRC.contextlib.url],
  },
  {
    id: 'q-a5-5', topicId: 'a5-context', kind: 'scenario', difficulty: 3,
    prompt: 'A retry helper wraps the remote call in `except Exception: pass` and loops. Real failures vanish from the logs and one permanent error spins until the timeout. Fix it and say exactly what you catch, what you log and how you bound it.',
    modelAnswer: 'Catching Exception and passing hides both retryable and permanent failures, and it also swallows bugs such as a typo in the call. Fix: catch only the retryable types (a timeout or a connection error), let everything else propagate, bound the attempts with a counter and a deadline, log each failure with the request id, the exception type and the attempt number, and keep the chain with `raise ... from exc` when you re-raise. Verify with two tests: a transient error that succeeds on the second attempt, and a permanent error that fails fast without exhausting the retries.',
    rubric: ['Calls out the swallowed exception as the root problem', 'Catches specific retryable types and re-raises the rest', 'Bounds attempts and logs with context'],
    explanation: 'A bare `except Exception: pass` converts every failure into silence, including programming errors. Retry logic needs a narrow exception type, a bound, and a log line, otherwise the only signal left is a timeout.',
    hints: ['Which exception can actually succeed on retry?', 'What does the log show after a permanent failure?'],
    sources: PYC,
  },
  {
    id: 'q-a5-6', topicId: 'a5-context', kind: 'scenario', difficulty: 3,
    prompt: 'A function opens a log file, then opens a socket. When the socket connect raises, the file handle is never closed and the process slowly runs out of descriptors. Fix it, and say how you would test the failure path.',
    modelAnswer: 'The second acquisition sits outside the first resource\'s cleanup, so the exception skips the close. Fix it by nesting the acquisitions in `with` blocks so each resource is released when its block exits, or by registering them on a `contextlib.ExitStack` as they are acquired, which releases everything already opened when a later acquisition raises. Test it by forcing the socket to raise (a monkeypatched connector or an unreachable host) and asserting the file descriptor count is back to baseline afterwards.',
    rubric: ['Identifies the unclosed handle on the failure path', 'Uses nested with blocks or ExitStack', 'Tests the failure path and checks descriptors or the handle state'],
    explanation: 'Cleanup must be tied to acquisition order. `ExitStack` exists for the case where the number of resources is decided at runtime: each `enter_context` registers its own exit, so a later failure still unwinds the earlier ones.',
    hints: ['Which resource is open when the exception fires?', 'What releases it?'],
    sources: [SRC.pyCompound.url, SRC.contextlib.url, SRC.pep343.url],
  },
];
