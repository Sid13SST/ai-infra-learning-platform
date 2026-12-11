import type { Lesson } from '../types';
import { SRC } from './curriculum';

export const week1Lessons: Lesson[] = [
  {
    topicId: 'a1-objects',
    objectives: [
      'Separate identity, equality and mutability when reading Python code',
      'Predict what a function call does to the caller\'s object',
      'Recognise aliasing bugs such as shared mutable default arguments',
    ],
    sections: [
      {
        heading: 'Names are references, not boxes',
        paragraphs: [
          'A Python name does not contain a value. It is bound to an object, and several names can be bound to the same object. Assignment rebinds a name; it does not copy the object.',
          'Two comparisons answer different questions. `a == b` asks whether the values are equal, which calls `__eq__`. `a is b` asks whether the two names point at the same object. Use `is` for singletons such as `None`, and `==` for values.',
        ],
        bullets: [
          '`a = b` binds `a` to the object `b` refers to. There is still one object.',
          '`a = b[:]` or `list(b)` creates a new shallow copy; nested objects are still shared.',
          'Rebinding a parameter inside a function does not change the caller\'s name.',
        ],
      },
      {
        heading: 'Mutability decides what can leak across a boundary',
        paragraphs: [
          'Integers, strings, tuples and frozensets are immutable: operations produce new objects instead of changing the old one. Lists, dicts and sets are mutable: methods change the object in place, and every name bound to it sees the change.',
          'A tuple is only shallowly immutable. If it holds a list, the tuple cannot be rebound to a different list, but the list\'s contents can still change, so a tuple is not automatically safe as a dict key.',
        ],
      },
      {
        heading: 'What actually happens when you call a function',
        paragraphs: [
          'Arguments are passed by object reference, sometimes called call-by-sharing. The parameter name is bound to the same object the caller passed. If the function mutates that object, the caller sees the change. If the function rebinds the parameter, the caller does not.',
          'This is why `lst.append(x)` changes the caller\'s list while `lst = lst + [x]` does not. The first mutates, the second rebinds.',
        ],
      },
      {
        heading: 'The mutable default argument trap',
        paragraphs: [
          'Default argument values are evaluated once, when the function object is created, not on each call. A list or dict default is therefore shared by every call that does not pass the argument, and mutations accumulate across calls.',
          'The fix is a `None` sentinel: accept `None` as the default and create a fresh container inside the function.',
        ],
      },
      {
        heading: 'Shallow and deep copies',
        paragraphs: [
          '`copy.copy` and slicing copy the outer container only. For a list of dicts, the dicts are shared. `copy.deepcopy` recurses, which is correct for nested structures but can be slow and can fail on objects that cannot be copied.',
          'In backend code the honest answer is usually to avoid shared mutable state in the first place: build a new structure, or pass immutable data across boundaries.',
        ],
      },
    ],
    examples: [
      {
        title: 'Mutation versus rebinding',
        code: `def add_tag_mutates(tags, tag):
    tags.append(tag)          # mutates the caller's list
    return tags

def add_tag_returns(tags, tag):
    tags = tags + [tag]       # rebinds a local name
    return tags

original = ["python"]
add_tag_returns(original, "async")
print(original)               # ['python']

add_tag_mutates(original, "async")
print(original)               # ['python', 'async']`,
        note: 'Same intent, different effect. The second function changes state the caller still holds a reference to.',
      },
      {
        title: 'Shared default argument',
        code: `def collect(item, bucket=[]):      # bucket is created once
    bucket.append(item)
    return bucket

print(collect("a"))   # ['a']
print(collect("b"))   # ['a', 'b']  <- not ['b']

def collect_fixed(item, bucket=None):
    if bucket is None:
        bucket = []
    bucket.append(item)
    return bucket`,
        note: 'The default list lives on the function object. Every call that omits the argument reuses it.',
      },
      {
        title: 'Shallow copy still shares inner objects',
        code: `import copy

rows = [{"id": 1}, {"id": 2}]
shallow = rows[:]
shallow[0]["id"] = 99
print(rows[0]["id"])          # 99 - the inner dict is shared

deep = copy.deepcopy(rows)
deep[0]["id"] = 7
print(rows[0]["id"])          # 99 - unaffected`,
        note: 'Copy depth is the question to ask, not just "did I copy it".',
      },
    ],
    useCases: [
      'Request handling: a handler that mutates a shared config dict at runtime corrupts every other request.',
      'Caching: returning a cached list lets a caller mutate the cache entry, so later readers get wrong data.',
      'Worker state: a module-level accumulator that grows per task is a memory leak and a cross-task data leak.',
    ],
    mistakes: [
      {
        mistake: 'Assuming `a = b` copies a list.',
        why: 'Both names bind to one object, so a mutation through either name is visible through the other.',
        fix: 'Copy explicitly (`b[:]`, `list(b)`, `copy.deepcopy`) or pass immutable data.',
      },
      {
        mistake: 'Using `is` to compare values.',
        why: 'Identity is not equality. Small integers and some strings are interned, which makes `is` appear to work in tests and fail on real input.',
        fix: 'Use `==` for values and reserve `is` for `None`, `True`, `False` and sentinel objects.',
      },
      {
        mistake: 'A mutable default argument.',
        why: 'Defaults are evaluated once at function definition, so state persists across calls.',
        fix: 'Default to `None` and build the container inside the function.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write `with_tag(tags: list[str], tag: str) -> list[str]` that returns a new list with the tag appended and never mutates the input. Then write a second version that mutates on purpose, name it clearly, and add a docstring saying so.',
        solution: `def with_tag(tags: list[str], tag: str) -> list[str]:
    """Return a new list with tag appended. The input list is not modified."""
    return [*tags, tag]

def add_tag_in_place(tags: list[str], tag: str) -> None:
    """Mutate tags in place. Callers share this list, so use deliberately."""
    tags.append(tag)`,
        note: 'Naming the mutating version makes the side effect visible at the call site, which is the real fix.',
      },
      {
        kind: 'debugging',
        prompt: 'This function returns more items on every call even though the caller passes nothing. Explain why and fix it.\n\n```python\ndef queue_event(event, buffer=[]):\n    buffer.append(event)\n    return buffer\n```',
        solution: `def queue_event(event, buffer=None):
    if buffer is None:
        buffer = []
    buffer.append(event)
    return buffer`,
        note: 'The default list is created once and stored on the function object, so it is shared across calls.',
      },
    ],
    interviewQuestions: [
      'What is the difference between `is` and `==` in Python?',
      'Are Python function arguments passed by value or by reference?',
      'Why can a tuple that contains a list not be used as a dictionary key?',
      'How would you find where a list is being mutated unexpectedly in a service?',
    ],
    sources: [SRC.pyModel, SRC.pyTut, SRC.pyClasses],
  },

  {
    topicId: 'a2-collections',
    objectives: [
      'Choose the container that matches the access pattern',
      'State the average cost of list, dict and set operations',
      'Use dicts and sets for membership-heavy code instead of lists',
    ],
    sections: [
      {
        heading: 'Pick the container from the access pattern',
        paragraphs: [
          'A list is an ordered sequence with integer positions. A dict maps keys to values and preserves insertion order. A set stores unique hashable elements with fast membership tests. A tuple is a fixed-length record that can be hashed and used as a key.',
          'The choice is an engineering decision about the operations the code performs most: index access, key lookup, membership, ordering, or uniqueness.',
        ],
      },
      {
        heading: 'Costs that matter in a service',
        paragraphs: [
          'List append is amortised O(1); inserting or removing at the front is O(n) because the rest shifts. A membership test on a list is O(n). Dict and set lookups are O(1) on average, degrading with hash collisions.',
          'A loop that does `if item in some_list` inside another loop is O(n*m). Turning `some_list` into a set makes it O(n+m). That single change fixes a large share of slow Python endpoints.',
        ],
      },
      {
        heading: 'Dicts as the default workhorse',
        paragraphs: [
          'Counting, grouping and indexing are dict jobs. `dict.get` with a default avoids a `KeyError`; `collections.defaultdict` removes the repeated check; `collections.Counter` counts in one line.',
          'Iterate with `.items()` when both key and value are needed, and iterate over a copy (`list(d)` or `list(d.items())`) when the loop mutates the dict.',
        ],
      },
      {
        heading: 'Sets for uniqueness and set algebra',
        paragraphs: [
          'A set removes duplicates and answers membership quickly. It also gives union, intersection and difference, which replace nested loops for "in both" and "in one but not the other" questions.',
          'Sets require hashable elements, so a list cannot be a set member; a tuple can. Sets do not promise order.',
        ],
      },
      {
        heading: 'Records: tuples and dataclasses',
        paragraphs: [
          'A tuple with positional meaning is fragile once it has three or more fields. A `dataclass` gives named fields, a readable repr and equality, which is worth the few extra lines.',
          'Immutability matters here: a `frozen=True` dataclass is hashable and safe to share.',
        ],
      },
    ],
    examples: [
      {
        title: 'Counting and grouping',
        code: `from collections import Counter, defaultdict

words = ["retry", "retry", "timeout", "retry"]
print(Counter(words).most_common(1))      # [('retry', 3)]

by_first_letter = defaultdict(list)
for w in words:
    by_first_letter[w[0]].append(w)
print(dict(by_first_letter))              # {'r': ['retry', 'retry', 'retry'], 't': ['timeout']}`,
        note: 'Both avoid a manual "if key not in dict" branch on every iteration.',
      },
      {
        title: 'Membership: list versus set',
        code: `allowed_ids = [f"user-{i}" for i in range(10_000)]

def check_list(uid):
    return uid in allowed_ids      # O(n)

allowed_set = set(allowed_ids)

def check_set(uid):
    return uid in allowed_set      # O(1) average`,
        note: 'With 10k entries the list version scans on average 5k elements per check.',
      },
      {
        title: 'Do not mutate a dict while iterating it',
        code: `counts = {"a": 1, "b": 0}

# for k in counts:            # RuntimeError: dictionary changed size during iteration
#     if counts[k] == 0:
#         del counts[k]

for k in list(counts):         # iterate over a snapshot
    if counts[k] == 0:
        del counts[k]`,
        note: 'The same rule applies to lists: iterate over a copy when the loop removes elements.',
      },
    ],
    useCases: [
      'Deduplicating provider ids before a bulk request, so the upstream sees each id once.',
      'Grouping log lines by request id with a defaultdict instead of repeated get and append.',
      'Checking whether a token is in a revocation list on every request: a set, refreshed periodically.',
    ],
    mistakes: [
      {
        mistake: 'Using a list for membership checks inside a loop.',
        why: 'Each check scans the list, so the loop becomes quadratic and latency grows with data size.',
        fix: 'Build a set or dict once, then check against it.',
      },
      {
        mistake: 'Mutating a dict or list while iterating it.',
        why: 'Python raises a runtime error for size changes, or silently skips elements for list mutation.',
        fix: 'Iterate over a copy, or collect keys to change and apply them after the loop.',
      },
      {
        mistake: 'Relying on set ordering.',
        why: 'Sets are unordered; iteration order is an implementation detail and changes with values and version.',
        fix: 'Sort explicitly when order matters, or use a dict, which preserves insertion order.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Given a list of log lines, return the three most common request ids and their counts, using one pass over the data. State the complexity.',
        solution: `from collections import Counter

def top_request_ids(lines: list[str], k: int = 3) -> list[tuple[str, int]]:
    ids = (line.split()[0] for line in lines if line.strip())
    return Counter(ids).most_common(k)

# Time O(n) to count plus O(u log u) to order the u distinct ids; space O(u).`,
        note: 'Counter.most_common uses a heap internally for small k, but the dominant cost is the single pass.',
      },
      {
        kind: 'debugging',
        prompt: 'This function is meant to remove expired entries but crashes with "dictionary changed size during iteration". Fix it and explain the rule.',
        solution: `def drop_expired(entries, now):
    for key in [k for k, exp in entries.items() if exp <= now]:
        del entries[key]
    return entries`,
        note: 'You cannot change a dict\'s size while iterating its view; snapshot the keys first.',
      },
    ],
    interviewQuestions: [
      'What is the average and worst-case complexity of a Python dict lookup, and why?',
      'When would you choose a list over a set for membership checks?',
      'Why can a list not be a set element?',
      'How does insertion order behave in a Python dict?',
    ],
    sources: [SRC.pyTut, SRC.pyModel],
  },

  {
    topicId: 'a3-functions',
    objectives: [
      'Read and write closures, including the late-binding pitfall',
      'Write a decorator that preserves metadata with functools.wraps',
      'Decide when a decorator is the right tool and when it hides control flow',
    ],
    sections: [
      {
        heading: 'Functions are objects',
        paragraphs: [
          'A `def` creates a function object and binds it to a name. That object can be passed as an argument, stored in a dict, returned from another function and given attributes. This is what makes decorators, callbacks and dependency injection possible without special syntax.',
        ],
      },
      {
        heading: 'Scope and closures',
        paragraphs: [
          'Name lookup follows local, enclosing, global, then builtin scope. A nested function that reads a variable from its enclosing function is a closure: the variable is kept alive after the outer call returns.',
          'To rebind an enclosing variable, declare `nonlocal`. To rebind a module-level name, declare `global`. Both are worth avoiding in service code because they make data flow hard to follow.',
        ],
      },
      {
        heading: 'Late binding',
        paragraphs: [
          'A closure captures the variable, not its value at definition time. Lambdas created in a loop therefore all see the final value of the loop variable. The fix is to bind the value at creation time with a default argument or `functools.partial`.',
        ],
      },
      {
        heading: 'Decorators',
        paragraphs: [
          'A decorator is a callable that takes a function and returns a replacement. `@decorate` above `def f()` is exactly `f = decorate(f)`. The wrapper usually calls the original, which is how logging, timing, retry and authentication are added once instead of at every call site.',
          'Use `functools.wraps` so the wrapper keeps the original name, docstring and signature metadata; without it, tracebacks and introspection show the wrapper.',
          'A decorator that takes arguments needs one more layer: the outermost function takes the arguments and returns the actual decorator.',
        ],
      },
      {
        heading: 'When a decorator is the wrong tool',
        paragraphs: [
          'Decorators hide control flow. A retry decorator that sleeps and retries is fine; a decorator that swallows exceptions, opens transactions or mutates global state makes the call site lie about what happens.',
          'If a decorator needs configuration per call, a plain function or a small class is easier to read and test.',
        ],
      },
    ],
    examples: [
      {
        title: 'A decorator that keeps metadata',
        code: `import functools, time

def timed(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        try:
            return fn(*args, **kwargs)
        finally:
            elapsed = (time.perf_counter() - start) * 1000
            print(f"{fn.__name__} took {elapsed:.1f} ms")
    return wrapper

@timed
def fetch_batch(ids):
    """Fetch a batch of records."""
    return [{"id": i} for i in ids]

print(fetch_batch.__name__)   # fetch_batch, thanks to functools.wraps`,
        note: 'The timing is in a finally block so failures are measured too.',
      },
      {
        title: 'Closure state',
        code: `def make_counter():
    count = 0
    def increment():
        nonlocal count
        count += 1
        return count
    return increment

c = make_counter()
print(c(), c(), c())     # 1 2 3`,
        note: 'Each call to make_counter creates an independent closure with its own count.',
      },
      {
        title: 'Late binding in a loop',
        code: `funcs = [lambda: i for i in range(3)]
print([f() for f in funcs])        # [2, 2, 2]

funcs = [lambda i=i: i for i in range(3)]
print([f() for f in funcs])        # [0, 1, 2]`,
        note: 'The default argument captures the current value at definition time.',
      },
    ],
    useCases: [
      'A retry decorator that applies the same backoff policy to every provider call.',
      'Request-scoped dependency injection: a factory closure that holds the database handle for one request.',
      'Timing and tracing wrappers around handlers, added once at registration instead of in each handler.',
    ],
    mistakes: [
      {
        mistake: 'Forgetting `functools.wraps`.',
        why: 'The wrapped function loses its name and docstring, so logs and tracebacks point at the wrapper.',
        fix: 'Always decorate the wrapper with `@functools.wraps(fn)`.',
      },
      {
        mistake: 'Expecting a decorator to receive arguments without a factory layer.',
        why: '`@retry(3)` calls `retry(3)` first; if `retry` is a plain decorator, it receives `3` and fails.',
        fix: 'Write the decorator as a factory: outer function takes the options and returns the decorator.',
      },
      {
        mistake: 'Storing per-call state in the closure of a shared decorator.',
        why: 'The closure lives as long as the decorated function, so state leaks between requests.',
        fix: 'Keep mutable state in the caller\'s scope or in an explicit object.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write a `retry(times, base_delay)` decorator that retries only on a specified exception class, uses exponential backoff with the given base, and re-raises the last error when attempts run out.',
        solution: `import functools, time

def retry(times=3, base_delay=0.1, on=(ConnectionError,)):
    def decorator(fn):
        @functools.wraps(fn)
        def wrapper(*args, **kwargs):
            last = None
            for attempt in range(times):
                try:
                    return fn(*args, **kwargs)
                except on as exc:
                    last = exc
                    if attempt == times - 1:
                        break
                    time.sleep(base_delay * (2 ** attempt))
            raise last
        return wrapper
    return decorator`,
        note: 'Catching only the retryable exception class keeps programming errors loud.',
      },
      {
        kind: 'debugging',
        prompt: 'Every handler built in this loop logs the same model name. Explain and fix it.\n\n```python\nhandlers = {}\nfor model in ["small", "large"]:\n    handlers[model] = lambda payload: call(model, payload)\n```',
        solution: `handlers = {}
for model in ["small", "large"]:
    handlers[model] = functools.partial(call, model)`,
        note: 'Late binding: both lambdas close over the same `model` variable, which ends as "large".',
      },
    ],
    interviewQuestions: [
      'What is a closure and when is it useful?',
      'How does a decorator change a function object?',
      'What does functools.wraps do and why does it matter?',
      'Why do lambdas created in a loop often behave unexpectedly?',
    ],
    sources: [SRC.pyFunc, SRC.pyClasses],
  },

  {
    topicId: 'a4-iterators',
    objectives: [
      'Explain the iterator protocol (__iter__ and __next__)',
      'Stream large data with generators instead of building lists',
      'Reason about laziness, single-pass exhaustion and generator state',
    ],
    sections: [
      {
        heading: 'Iterable and iterator are different things',
        paragraphs: [
          'An iterable can produce an iterator: it implements `__iter__`. An iterator implements `__next__` and returns the next item, then raises `StopIteration` when exhausted.',
          'A list is an iterable but not an iterator: `iter([1, 2])` returns a list iterator. Generators are iterators already.',
        ],
      },
      {
        heading: 'What a for loop really does',
        paragraphs: [
          'A `for` loop calls `iter()` once, then `next()` repeatedly until `StopIteration`. Anything implementing that protocol works in a loop, which is why file objects, database cursors and sockets can all be iterated.',
        ],
      },
      {
        heading: 'Generators suspend instead of returning',
        paragraphs: [
          'A function containing `yield` returns a generator object when called; the body runs only when the consumer asks for the next value. Local state is suspended between values, so the generator remembers where it was.',
          'This is how you process a large file line by line with constant memory instead of loading it all: the file object is already lazy, and a generator pipeline keeps it that way.',
        ],
      },
      {
        heading: 'Laziness has rules',
        paragraphs: [
          'A generator is single-pass. Once exhausted it yields nothing more, and there is no reset. If two loops need the data, either recreate the generator or materialise it in a list.',
          'Lazy pipelines also defer errors: an exception inside a generator is raised when the consumer reaches that point, not when the generator is created. That matters for where you put try/except.',
        ],
      },
      {
        heading: 'Generator expressions',
        paragraphs: [
          '`(x * 2 for x in data)` is a lazy generator; `[x * 2 for x in data]` builds a list. Use the generator form when the consumer streams, and the list form when you need length, indexing or repeated passes.',
        ],
      },
    ],
    examples: [
      {
        title: 'Streaming a large file',
        code: `def error_lines(path):
    with open(path, encoding="utf-8") as fh:
        for line in fh:                 # lazy: one line at a time
            if " ERROR " in line:
                yield line.rstrip("\\n")

count = sum(1 for _ in error_lines("app.log"))
print(count)`,
        note: 'Memory stays flat regardless of file size because nothing accumulates.',
      },
      {
        title: 'Chunking a stream',
        code: `from itertools import islice

def chunks(iterable, size):
    it = iter(iterable)
    while True:
        batch = list(islice(it, size))
        if not batch:
            return
        yield batch

for batch in chunks(range(10), 4):
    print(batch)      # [0, 1, 2, 3] [4, 5, 6, 7] [8, 9]`,
        note: 'The same shape is used to batch provider requests or database inserts.',
      },
      {
        title: 'Exhausted generators',
        code: `def numbers():
    yield from range(3)

gen = numbers()
print(list(gen))    # [0, 1, 2]
print(list(gen))    # [] - already exhausted`,
        note: 'If you need the values twice, materialise once and iterate the list.',
      },
    ],
    useCases: [
      'Reading a multi-gigabyte log file to compute counts without loading it into memory.',
      'Batching database rows into provider requests of 100 items each.',
      'Paging through an upstream API lazily so the caller can stop early.',
    ],
    mistakes: [
      {
        mistake: 'Reusing an exhausted generator.',
        why: 'A generator is a one-shot iterator; the second loop sees nothing and the bug looks like empty data.',
        fix: 'Recreate the generator, or materialise to a list when multiple passes are needed.',
      },
      {
        mistake: 'Calling `len()` on a generator.',
        why: 'Generators have no length; consuming them to count destroys the data for the real consumer.',
        fix: 'Count while streaming (`sum(1 for _ in gen)`) or use a list when length is required.',
      },
      {
        mistake: 'Assuming a generator runs eagerly so errors surface at creation.',
        why: 'The body does not execute until iteration, so exceptions appear later and in a different place.',
        fix: 'Wrap the consuming loop in the error handling, or validate inputs before creating the generator.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write a generator `read_batches(path, size)` that yields lists of at most `size` lines from a file and never holds more than one batch in memory. Add a test that the last batch may be smaller.',
        solution: `def read_batches(path, size):
    batch = []
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            batch.append(line.rstrip("\\n"))
            if len(batch) == size:
                yield batch
                batch = []
    if batch:
        yield batch`,
        note: 'Yield the finished batch and start a new list, so the consumer never sees the same list object mutated.',
      },
      {
        kind: 'debugging',
        prompt: 'The second loop prints nothing. Explain why and give two fixes.\n\n```python\ngen = (x for x in range(3))\nprint(list(gen))\nprint(list(gen))\n```',
        solution: `gen = (x for x in range(3))
values = list(gen)
print(values)
print(values)   # reuse the materialised list

# or recreate: gen = (x for x in range(3)) before the second pass`,
        note: 'A generator is exhausted after the first pass; it is not a reusable collection.',
      },
    ],
    interviewQuestions: [
      'What is the difference between an iterable and an iterator?',
      'How does a generator reduce memory usage?',
      'What happens if you iterate an exhausted generator?',
      'When would you choose a list comprehension over a generator expression?',
    ],
    sources: [SRC.pyFunc, SRC.pep255],
  },

  {
    topicId: 'a5-context',
    objectives: [
      'Write a context manager with contextlib.contextmanager',
      'Handle, re-raise and chain exceptions deliberately',
      'Avoid bare except blocks and swallowed failures',
    ],
    sections: [
      {
        heading: 'The with statement guarantees cleanup',
        paragraphs: [
          'A `with` block calls `__enter__` on entry and `__exit__` on exit, including when the block raises. That is the whole point: cleanup that must happen is attached to the block instead of repeated in every code path.',
          'Files, locks, database transactions and temporary directories are the standard cases. If you find yourself writing `try/finally` around the same two lines repeatedly, a context manager is the abstraction.',
        ],
      },
      {
        heading: 'Writing one with contextlib',
        paragraphs: [
          '`@contextlib.contextmanager` turns a generator into a context manager. Code before `yield` is setup, the yielded value becomes the `as` target, and code after `yield` is teardown.',
          'If the block raises, the exception is thrown at the `yield` point. To guarantee teardown you must wrap the `yield` in `try/finally`; otherwise an exception skips the cleanup lines.',
        ],
      },
      {
        heading: 'Catch what you can handle',
        paragraphs: [
          '`except Exception` catches normal errors; a bare `except:` also catches `KeyboardInterrupt` and `SystemExit`, which usually should propagate. Catch the narrowest type you can act on, and let everything else fail loudly.',
          'Logging an exception and continuing with broken state is worse than crashing: the failure surfaces later, far from the cause.',
        ],
      },
      {
        heading: 'Exception chaining keeps the cause visible',
        paragraphs: [
          'Raising a new error inside an `except` block sets `__context__` implicitly. `raise NewError(...) from exc` sets `__cause__` explicitly and reads as "this failed because of that". `from None` suppresses the chain when the original error is noise, for example a low-level parse error the caller cannot act on.',
        ],
      },
      {
        heading: 'Custom exception hierarchies',
        paragraphs: [
          'A small hierarchy lets callers distinguish retryable from fatal failures without parsing messages: a base `ServiceError`, with `TransientError` and `PermanentError` below it. The gateway and worker layers then branch on the type.',
        ],
      },
    ],
    examples: [
      {
        title: 'A transaction context manager',
        code: `from contextlib import contextmanager

class Tx:
    def __init__(self):
        self.statements = []
    def commit(self):
        print("commit", len(self.statements))
    def rollback(self):
        print("rollback")

@contextmanager
def transaction(tx):
    try:
        yield tx
    except Exception:
        tx.rollback()
        raise
    else:
        tx.commit()

with transaction(Tx()) as tx:
    tx.statements.append("insert")`,
        note: 'The try/except/else inside the generator is what makes commit-on-success and rollback-on-error explicit.',
      },
      {
        title: 'Chaining exceptions',
        code: `class ProviderError(Exception):
    pass

def call_provider(payload):
    try:
        int(payload["tokens"])
    except (KeyError, ValueError) as exc:
        raise ProviderError("provider response missing token count") from exc

try:
    call_provider({})
except ProviderError as exc:
    print(type(exc.__cause__).__name__)   # KeyError`,
        note: 'The caller sees the domain error and can still inspect the original cause.',
      },
      {
        title: 'Why finally with a return is a trap',
        code: `def bad():
    try:
        raise ValueError("boom")
    finally:
        return "swallowed"

print(bad())    # swallowed - the exception is discarded`,
        note: 'A return in a finally block discards the in-flight exception. Never do this.',
      },
    ],
    useCases: [
      'Wrapping a database transaction so a failed request never leaves a partial write.',
      'Acquiring a semaphore around an outbound provider call and always releasing it.',
      'Converting provider errors into a domain error type at the boundary, keeping the original cause.',
    ],
    mistakes: [
      {
        mistake: 'Using a bare `except:` around a block.',
        why: 'It catches `KeyboardInterrupt` and `SystemExit` and hides every bug in the block.',
        fix: 'Catch the specific exception types you can handle; let the rest propagate.',
      },
      {
        mistake: 'Forgetting `try/finally` inside a `@contextmanager`.',
        why: 'If the block raises, the teardown code after `yield` never runs.',
        fix: 'Wrap `yield` in `try/finally` and put cleanup in the finally block.',
      },
      {
        mistake: 'Raising a new error without `from exc`.',
        why: 'The original cause is still in the context but the intent is unclear, and tools may show only the new error.',
        fix: 'Use `raise NewError(...) from exc`, or `from None` when you deliberately hide the cause.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write a `locked(lock)` context manager using contextlib that always releases the lock, and a `retry_once` helper that retries a transient error exactly once and chains the second failure.',
        solution: `from contextlib import contextmanager

@contextmanager
def locked(lock):
    lock.acquire()
    try:
        yield
    finally:
        lock.release()

def retry_once(fn):
    try:
        return fn()
    except TransientError as exc:
        try:
            return fn()
        except TransientError as second:
            raise RuntimeError("retry failed") from second`,
        note: 'Cleanup lives in finally; the second failure keeps the chain to the real cause.',
      },
      {
        kind: 'debugging',
        prompt: 'This handler never returns an error to the client, even when the database is down. Explain why and rewrite it.',
        solution: `try:
    result = db.query(sql)
except Exception:
    pass            # swallows the failure; result is unbound on the next line
return result

# rewrite
try:
    result = db.query(sql)
except DBUnavailable as exc:
    logger.warning("db unavailable", extra={"sql": sql})
    raise ServiceUnavailable("database unavailable") from exc`,
        note: 'Swallowing the exception also leaves `result` undefined, so the real failure appears later as an UnboundLocalError.',
      },
    ],
    interviewQuestions: [
      'How does the with statement guarantee cleanup?',
      'What is the difference between __cause__ and __context__?',
      'Why is a bare except dangerous?',
      'How would you model retryable versus fatal errors in a service?',
    ],
    sources: [SRC.pyCompound, SRC.pep343, SRC.pyExc],
  },
];
