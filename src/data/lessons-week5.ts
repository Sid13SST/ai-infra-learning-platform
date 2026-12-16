import type { Lesson } from '../types';
import { SRC } from './curriculum';

export const week5Lessons: Lesson[] = [
  {
    topicId: 'c4-proc',
    objectives: [
      'Explain what a process owns that a thread does not',
      'Say what the GIL does and does not limit in CPython',
      'Choose between processes, threads and asyncio for a given workload',
      'Describe what a context switch costs and why the scheduler switches at all',
    ],
    sections: [
      {
        heading: 'A process is the unit of isolation, a thread is the unit of scheduling',
        paragraphs: [
          'A process owns an address space, file descriptors and credentials. A thread is a path of execution inside one process: it shares the address space, the open files and the heap with its siblings, and has only its own stack and registers (pthreads(7)).',
          'That split decides what a bug can reach. A crash in one process cannot corrupt another process\'s memory, while a thread that writes through a shared reference corrupts data for every other thread in the same process. `fork(2)` gives the child a separate memory image, implemented with copy-on-write pages, so a write in either process does not affect the other.',
        ],
        bullets: [
          'Process boundary: memory, file descriptors, signal handlers, credentials.',
          'Thread boundary: stack and registers only; heap and globals are shared.',
          'A thread is cheaper to create than a process, and far more dangerous to share data with.',
        ],
      },
      {
        heading: 'The scheduler decides who runs, and switching is not free',
        paragraphs: [
          'More runnable threads than CPUs means the scheduler has to choose. Linux scheduling policy and priority decide the order (sched(7)); a voluntary switch happens when a task blocks on I/O or a lock, an involuntary one when its time slice ends or a higher-priority task wakes.',
          'Every switch saves registers and switches stack and cache context, so a workload with thousands of runnable threads spends real time switching instead of working. That is why thread pools are bounded and why "one thread per request" collapses under load.',
        ],
      },
      {
        heading: 'What the GIL actually costs in CPython',
        paragraphs: [
          'In CPython the Global Interpreter Lock allows only one thread to execute Python bytecode at a time, so threads do not speed up CPU-bound Python. The docs are explicit: for CPU-bound work use `multiprocessing` or `ProcessPoolExecutor`; threading is the right model for running multiple I/O-bound tasks at once.',
          'The GIL is released around blocking I/O and inside many C extensions, which is why threads still help when the work is waiting on a socket or a disk. As of Python 3.13 free-threaded builds can disable the GIL, but that is not the default build.',
        ],
      },
      {
        heading: 'Picking the model',
        paragraphs: [
          'CPU-bound work needs separate processes: one interpreter per core, data crossing the boundary by pickle or shared memory. I/O-bound work with blocking libraries fits threads or a process pool, because the wait happens off the interpreter. I/O-bound work with async libraries fits `asyncio`, which multiplexes thousands of waits on one thread.',
          'The mistake to avoid is mixing them blindly: an async framework calling a blocking driver gains nothing, and a process pool used for tiny tasks pays the serialisation cost per task.',
        ],
        bullets: [
          'Many small CPU tasks: chunk them, do not submit one process task per item.',
          'Many concurrent connections: asyncio, not a thread each.',
          'Blocking library you cannot replace: threads, sized to the pool the downstream can take.',
        ],
      },
    ],
    examples: [
      {
        title: 'Same work, two executors',
        code: `from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

def crunch(n):            # CPU-bound
    return sum(i * i for i in range(n))

def fetch(url):           # I/O-bound, blocking
    return requests.get(url, timeout=5).status_code

# CPU-bound: separate interpreters, real parallelism
with ProcessPoolExecutor(max_workers=4) as pool:
    results = list(pool.map(crunch, [10**6] * 4))

# I/O-bound: threads are enough, the GIL is released while waiting
with ThreadPoolExecutor(max_workers=20) as pool:
    codes = list(pool.map(fetch, urls))`,
        note: 'The workload decides the executor. Swapping them gives the same results with none of the benefit.',
      },
      {
        title: 'A process boundary that survives a crash',
        code: `import multiprocessing as mp

def parse_chunk(path, out):
    try:
        out.put(parse(path))
    except Exception:
        out.put(None)          # the failure is contained in this process

if __name__ == "__main__":
    ctx = mp.get_context("spawn")
    q = ctx.Queue()
    procs = [ctx.Process(target=parse_chunk, args=(p, q)) for p in paths]
    for p in procs: p.start()
    for p in procs: p.join()
    rows = [q.get() for _ in procs]`,
        note: 'A segfault in a parser kills one worker, not the whole service, which is the reason to pay for a process here.',
      },
    ],
    useCases: [
      'A web worker that spends its time waiting on a database: threads or asyncio, not one process per request.',
      'A batch job that hashes or compresses gigabytes: a process pool sized to the core count.',
      'A parser with a C extension that can crash on malformed input: separate processes, so one bad file does not take down the job.',
    ],
    mistakes: [
      {
        mistake: 'Using threads to speed up CPU-bound Python.',
        why: 'The GIL lets only one thread run Python bytecode at a time, so the wall time barely moves while the complexity of shared state goes up.',
        fix: 'Use `ProcessPoolExecutor` or `multiprocessing` for CPU-bound work.',
      },
      {
        mistake: 'Starting one thread or process per request or per item.',
        why: 'Creation and switching dominate, memory grows with the count, and downstream systems get flooded with no backpressure.',
        fix: 'Use a bounded pool and a queue; size the pool to the CPU count or to what the downstream can absorb.',
      },
      {
        mistake: 'Sharing a mutable object between threads without a lock.',
        why: 'Interleaved reads and writes produce states no single thread would create, and the failure appears only under load.',
        fix: 'Do not share mutable state, or guard every access with a lock and keep the critical section small.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write the same job twice: sum the squares of the first million integers, once with a ThreadPoolExecutor and once with a ProcessPoolExecutor, four workers each. Time both and explain the difference in one sentence.',
        solution: `import time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

def crunch(n):
    return sum(i * i for i in range(n))

def run(pool_cls):
    started = time.perf_counter()
    with pool_cls(max_workers=4) as pool:
        list(pool.map(crunch, [10**6] * 4))
    return time.perf_counter() - started

print("threads", round(run(ThreadPoolExecutor), 2))
print("processes", round(run(ProcessPoolExecutor), 2))
# processes finish near a quarter of the thread time: the GIL serialises
# the bytecode in the threaded version`,
        note: 'If the two numbers are close, the work is not where you think it is. Measure before choosing a model.',
      },
      {
        kind: 'debugging',
        prompt: 'A service uses a ThreadPoolExecutor with 8 workers and a blocking HTTP client. Under load, p99 latency climbs while CPU sits at 20%. What is the bottleneck, and what would you change first?',
        solution: `# CPU at 20% with latency climbing means the workers are waiting, not computing
# 8 workers cap concurrency at 8 in-flight requests; everything else queues

# first change: raise the worker count to what the downstream can take, and set
# a client timeout so a slow upstream cannot hold a worker forever
# second: if the client has an async version, move to asyncio and drop the
# thread-per-request model entirely`,
        note: 'A pool is a queue with a fixed number of servers. Latency at 20% CPU is the queue, not the processor.',
      },
    ],
    interviewQuestions: [
      'What does a process own that a thread does not?',
      'What does the GIL prevent, and what does it not prevent?',
      'When is a process pool the wrong choice?',
      'What happens to a running thread when the scheduler preempts it?',
      'Why does an async framework calling a blocking driver gain nothing?',
    ],
    sources: [SRC.pyThreading, SRC.pyFutures, SRC.manFork, SRC.manSched],
  },
  {
    topicId: 'c5-mem',
    objectives: [
      'Separate stack, heap and mapped memory in a running process',
      'Explain reference counting and what the cycle collector adds',
      'Read RSS against virtual size without confusing the two',
      'Recognise the common shapes of a memory leak in a service',
    ],
    sections: [
      {
        heading: 'Three regions that behave differently',
        paragraphs: [
          'Each thread gets its own stack, which holds frames and locals and is freed automatically when the frame returns. The heap holds objects created at runtime and lives as long as something references them. Mapped regions are the third piece: files and anonymous memory the kernel maps into the address space with `mmap(2)`.',
          'A stack overflow is a runaway recursion; a heap growth is a leak; a mapped region is usually a library, a shared object or a file you mapped on purpose. Knowing which one grew tells you where to look.',
        ],
        bullets: [
          'Stack: per thread, small, freed on return, overflow means unbounded recursion.',
          'Heap: shared, grows with live objects, freed when unreachable.',
          'Mapped: files and shared libraries; visible in the process maps.',
        ],
      },
      {
        heading: 'Python frees by reference count, then by cycle collection',
        paragraphs: [
          'CPython frees an object as soon as its reference count reaches zero. That handles most memory immediately and deterministically, which is why `with` blocks and explicit `del` of large structures matter.',
          'Reference counting cannot free a cycle: two objects pointing at each other keep each other alive at a non-zero count. The optional cycle collector in the `gc` module finds those groups and frees them, which is the part you can tune, disable or inspect with `gc.set_debug(gc.DEBUG_LEAK)`.',
        ],
      },
      {
        heading: 'Virtual size, resident size and what a leak looks like',
        paragraphs: [
          'Virtual size is address space reserved, including mappings not backed by physical pages yet. Resident set size is the memory actually in RAM. A process can show gigabytes of virtual size while using tens of megabytes resident, so RSS is the number to watch for growth.',
          '`/proc/<pid>/status` reports both, and `smaps` breaks the resident memory down by mapping, which is how you tell a Python heap leak from a growing mapped file.',
        ],
        bullets: [
          'Watch RSS over hours, not one sample: a sawtooth is normal, a staircase is not.',
          'A cache with no bound looks exactly like a leak and is fixed the same way.',
          'Freed memory may not return to the OS immediately; fragmentation is not the same as a leak.',
        ],
      },
      {
        heading: 'The four leaks you will actually meet',
        paragraphs: [
          'An unbounded cache or registry keyed by request id. A module-level list that grows per task. A reference cycle holding a large object, especially one with a `__del__`. A closure or callback registered and never removed, which keeps its captured state alive.',
          'Each has the same diagnostic shape: the object count grows with traffic while the code looks correct. `tracemalloc` snapshots taken before and after a load test point at the allocating line.',
        ],
      },
    ],
    examples: [
      {
        title: 'A cache that is a leak',
        code: `from functools import lru_cache

@lru_cache(maxsize=None)          # unbounded: one entry per distinct argument
def load_config(tenant_id: str):
    return fetch_config(tenant_id)

# bounded instead: evict the least recently used entry
@lru_cache(maxsize=512)
def load_config_bounded(tenant_id: str):
    return fetch_config(tenant_id)`,
        note: '`maxsize=None` is a decision to keep every result forever. In a multi-tenant service that is a leak with a friendly name.',
      },
      {
        title: 'Reference counting, cycles and what the collector frees',
        code: `import gc, sys

class Node:
    def __init__(self):
        self.peer = None

a, b = Node(), Node()
a.peer, b.peer = b, a          # a cycle: counts never reach zero
del a, b
print(gc.collect())            # > 0: the cycle collector freed them

big = {"rows": list(range(1_000_000))}
print(sys.getrefcount(big))    # references include the temporary in the call
del big                        # count hits zero, freed immediately`,
        note: 'Most Python objects die by reference count. Cycles need the collector, and a large object inside a cycle lives until a collection runs.',
      },
    ],
    useCases: [
      'A service whose RSS climbs steadily over a day while request latency is flat: an unbounded cache or a registry keyed by request.',
      'A worker that dies with a stack overflow on one input: unbounded recursion, not a memory leak.',
      'A container killed by the OOM killer while the process reports low heap use: the growth is in mapped memory or a child process.',
    ],
    mistakes: [
      {
        mistake: 'Treating virtual size as memory used.',
        why: 'Reserved address space is not resident memory, so alerting on virtual size pages someone for a number that never costs RAM.',
        fix: 'Alert on RSS and on the container limit; use `smaps` when you need to know which mapping grew.',
      },
      {
        mistake: 'Caching without a bound and calling it a performance fix.',
        why: 'Every distinct key stays alive, so memory grows with traffic and the process is killed hours later with no obvious cause.',
        fix: 'Bound the cache, or use an LRU with a size, and watch the eviction count.',
      },
      {
        mistake: 'Assuming freed memory returns to the OS immediately.',
        why: 'The allocator keeps arenas for reuse, so RSS can stay flat or high after a spike while the live set is small.',
        fix: 'Measure the live object count with `tracemalloc` or `gc`, not just RSS, before calling it a leak.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write a script that leaks deliberately: a module-level dict keyed by a uuid, one entry per call. Run it for 200,000 iterations, printing RSS every 50,000, then fix it with a bounded structure and show the difference.',
        solution: `import os, uuid

REGISTRY = {}                       # leaks

def touch():
    REGISTRY[str(uuid.uuid4())] = "x" * 64

def rss_mb():
    with open("/proc/self/status") as fh:
        for line in fh:
            if line.startswith("VmRSS:"):
                return int(line.split()[1]) / 1024
    return 0.0

for i in range(1, 200_001):
    touch()
    if i % 50_000 == 0:
        print(i, round(rss_mb(), 1), "MB")

# fix: keep only the last N keys
from collections import deque
RECENT = deque(maxlen=1000)`,
        note: 'RSS rising in steps that match the loop count is the signature. The fix is a bound, not a smaller object.',
      },
      {
        kind: 'debugging',
        prompt: 'A worker is killed by the OOM killer every few hours. Heap profiling shows a stable live set, RSS keeps climbing, and the process maps a growing region. What do you check and what is the likely cause?',
        solution: `# 1. /proc/<pid>/smaps_rollup and smaps: which mapping grows
# 2. if it is a file mapping, the code is mmap-ing files or writing a log
#    through a mapped buffer without unmapping
# 3. if it is the heap and tracemalloc shows a flat live set, look at
#    fragmentation or at memory held by C extensions outside tracemalloc

# likely cause: mapped memory, not Python objects - mmap without munmap, or a
# child process counted in the container total`,
        note: 'A flat live set with a climbing RSS is the signal that the growth is outside the Python heap.',
      },
    ],
    interviewQuestions: [
      'What lives on the stack and what lives on the heap?',
      'How does CPython free an object, and what does the cycle collector add?',
      'Why can RSS grow while the live object set is flat?',
      'What does the OOM killer look at, and what does that mean for a container limit?',
      'How would you find the line that allocates the leaked objects?',
    ],
    sources: [SRC.manMmap, SRC.manProc, SRC.pyGc],
  },
  {
    topicId: 'c6-locks',
    objectives: [
      'Name the four conditions a deadlock needs and which one you can remove',
      'Distinguish a race condition from an atomicity bug',
      'Choose between a lock, a semaphore and a queue',
      'Keep critical sections small enough that the lock is not the bottleneck',
    ],
    sections: [
      {
        heading: 'A race is about interleaving, not about speed',
        paragraphs: [
          'A race condition exists when the result depends on the order in which two executions interleave. It does not need threads to be fast: two processes, two requests or a signal handler and the main loop all create the same window.',
          'The canonical shape is read, decide, write. Both readers see the same value, both decide from it, and the second write erases the first. A lock fixes it by making the three steps one unit; an atomic operation or a database constraint removes the window instead.',
        ],
        bullets: [
          'Check-then-act on shared state is the most common race in backend code.',
          'A test that passes ten times proves nothing about a race.',
          'The fix belongs where the state lives, not where the symptom shows up.',
        ],
      },
      {
        heading: 'Mutex, semaphore, queue',
        paragraphs: [
          'A mutex allows one holder at a time and is for protecting a shared structure. A semaphore allows N holders and is for limiting concurrency: connections, permits, in-flight requests. A queue moves work between threads and gives you backpressure as a side effect, because a bounded queue blocks the producer.',
          'In Python, `threading.Lock` is a mutex, `threading.Semaphore` is the counting one, and `queue.Queue` is the bounded hand-off. A POSIX mutex must be unlocked by the thread that locked it (pthread_mutex_lock(3p)), which is why a lock is not a general-purpose signal.',
        ],
      },
      {
        heading: 'Deadlock: four conditions, remove one',
        paragraphs: [
          'A deadlock needs mutual exclusion, hold-and-wait, no preemption and a circular wait. You rarely remove the first, cannot usually remove the third, so the practical fixes are removing hold-and-wait (acquire everything at once, or fail fast with a timeout) and removing the cycle (a global lock order).',
          'pthreads(7) notes that a thread that holds a lock and then blocks on another is the setup; the durable fix is that every code path takes the same locks in the same order. A lock with a timeout turns a hang into a retryable error, which is often enough for a service.',
        ],
        bullets: [
          'Two locks, one order, everywhere: the cycle cannot form.',
          'A lock held across a network call is a deadlock waiting for a slow upstream.',
          'Detected deadlock errors are for retrying; recurring ones are an ordering bug.',
        ],
      },
      {
        heading: 'What a lock costs, and how to hold it briefly',
        paragraphs: [
          'An uncontended lock is cheap; a contended one serialises everything behind it, and a lock held during I/O turns a fast path into a queue. Measure before adding a second lock to fix contention: the usual answer is a smaller critical section, a per-key lock, or removing the shared state entirely.',
          'The other cost is correctness risk: every lock adds a path where an exception leaves it held, which is why `with lock:` is not optional style but the only reliable way to release on failure.',
        ],
      },
      {
        heading: 'Prefer not to share',
        paragraphs: [
          'The cheapest lock is the one you do not need. Immutable data, thread-local state, a message queue between workers, or a database constraint instead of an application lock all remove the shared mutable state that races need.',
          'When the state must be shared across processes, an in-process lock is useless: you need the database, a distributed lock with a lease, or a design that makes the operation idempotent.',
        ],
      },
    ],
    examples: [
      {
        title: 'The check-then-act race and its two fixes',
        code: `# broken: both threads can pass the check
if not cache.get(key):
    cache[key] = expensive(key)

# fix 1: make the critical section atomic
with lock:
    if key not in cache:
        cache[key] = expensive(key)

# fix 2: remove the window entirely, one writer per key
value = cache.setdefault(key, expensive(key))   # expensive still runs twice
# or use a per-key lock / single-flight helper so only one call computes`,
        note: 'A lock around the check works but also blocks every other key. A per-key lock keeps concurrency.',
      },
      {
        title: 'Lock ordering removes the deadlock',
        code: `# deadlock: worker A takes account:1 then account:2, worker B the reverse
with lock(1):
    with lock(2):
        transfer()

# fix: always acquire in ascending id order, whichever direction the money moves
first, second = sorted([src_id, dst_id])
with lock(first):
    with lock(second):
        transfer()`,
        note: 'The ordering has to be applied by every path that takes both locks, or the cycle can still form.',
      },
    ],
    useCases: [
      'A counter incremented from several threads: an atomic counter or a lock, never `+=` on a shared int.',
      'A pool of 10 upstream connections used by 200 workers: a semaphore of 10, not a lock.',
      'A job handed from a producer thread to consumers: a bounded queue, which also gives backpressure.',
    ],
    mistakes: [
      {
        mistake: 'Holding a lock while calling an external service.',
        why: 'The lock is held for the duration of a network timeout, so every other thread queues behind a failure it cannot see.',
        fix: 'Do the call outside the lock and re-check state under the lock when writing back.',
      },
      {
        mistake: 'Two locks taken in different orders in different code paths.',
        why: 'That is a circular wait, so the deadlock appears only when both paths run at once, usually in production.',
        fix: 'Define one global order for locks and acquire in that order everywhere, or take both at once.',
      },
      {
        mistake: 'Using an in-process lock to protect state shared between processes.',
        why: 'Each process has its own lock object, so both "hold" it and neither excludes the other.',
        fix: 'Use the database, a unique constraint, or a distributed lock with a lease and fencing.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write a counter incremented by 10 threads, 100,000 times each, first without a lock and then with one. Run both a few times and explain why the unlocked total is not 1,000,000.',
        solution: `import threading

counter = 0
lock = threading.Lock()

def bump_locked():
    global counter
    for _ in range(100_000):
        with lock:
            counter += 1

def bump_unlocked():
    global counter
    for _ in range(100_000):
        counter += 1            # read, add, write: three bytecodes, not one

threads = [threading.Thread(target=bump_unlocked) for _ in range(10)]
[t.start() for t in threads]; [t.join() for t in threads]
print(counter)                  # < 1_000_000, and it changes every run`,
        note: 'The loss is the interleaving: two threads read the same value and both write value+1.',
      },
      {
        kind: 'debugging',
        prompt: 'A service hangs for exactly 30 seconds and then recovers, repeatedly. Two code paths take the same two locks in opposite order, and one of them makes an HTTP call while holding the first lock. Name the two changes you make.',
        solution: `# 1. remove the cycle: one global lock order, applied by both paths
first, second = sorted([a, b])
with lock(first):
    with lock(second):
        ...

# 2. shrink the critical section: never make the HTTP call while holding a lock.
#    Fetch outside, then re-acquire and validate the state before writing.`,
        note: 'The 30 seconds is the lock timeout expiring: the hang is the ordering bug, the recovery is the timeout.',
      },
    ],
    interviewQuestions: [
      'What four conditions must hold for a deadlock, and which one do you usually remove?',
      'What is the difference between a mutex and a semaphore?',
      'Why does a check-then-act on shared state race?',
      'Why is an in-process lock useless across processes?',
      'What does holding a lock during a network call cost?',
    ],
    sources: [SRC.pyThreading, SRC.manPthreadMutex, SRC.manPthreads],
  },
  {
    topicId: 'c7-io',
    objectives: [
      'Explain what a file descriptor is and where its limits come from',
      'Distinguish blocking, non-blocking and asynchronous I/O',
      'Read a readiness-based event loop well enough to debug it',
      'Diagnose descriptor leaks and the errors they cause',
    ],
    sections: [
      {
        heading: 'A file descriptor is a small integer into a per-process table',
        paragraphs: [
          'Everything a process reads or writes through the kernel is a file descriptor: sockets, pipes, files, terminals, event queues. Descriptors are per-process, inherited across `fork`, and numbered from the lowest free value.',
          'Each one costs a table entry and, for sockets, kernel buffers. The per-process limit (`ulimit -n`) is the usual cause of "too many open files" under load, and the leak that gets you there is almost always a socket or file opened on an error path and never closed.',
        ],
        bullets: [
          '`ls -l /proc/<pid>/fd | wc -l` counts what a process holds right now.',
          'A leaked descriptor is invisible until the limit is hit, then every open fails.',
          '`with open(...)` and `socket.close()` in `finally` are the fix, not a bigger limit.',
        ],
      },
      {
        heading: 'Blocking, non-blocking, readiness',
        paragraphs: [
          'A blocking read parks the thread until data arrives. A non-blocking descriptor returns immediately with `EAGAIN` when there is nothing to read, which is why the caller must then wait on readiness rather than spin. `fcntl(2)` sets `O_NONBLOCK`.',
          'Readiness notification is the third piece: `select`, `poll` and `epoll` tell you which descriptors can make progress without touching them one at a time. `epoll` keeps the set in the kernel and returns only the ready entries, which is what makes tens of thousands of connections workable on one thread.',
        ],
      },
      {
        heading: 'The event loop is a readiness loop',
        paragraphs: [
          'An event loop registers descriptors with the kernel, waits for readiness, runs the callbacks that can proceed, and repeats. Python exposes the portable version as `selectors`, which picks the best implementation for the platform (`EpollSelector` on Linux) and lets you register a file object or raw descriptor.',
          'This is why an async framework is only as non-blocking as the libraries under it: one blocking call inside a callback stops the loop, and every other connection waits for it.',
        ],
        bullets: [
          '`asyncio` runs on exactly this model: one thread, many registered descriptors.',
          'A callback that does CPU work starves every other connection.',
          'DNS resolution and some database drivers are still blocking, so they run in a thread pool.',
        ],
      },
      {
        heading: 'Timeouts and half-closed connections',
        paragraphs: [
          'A non-blocking socket that never becomes ready is a connection that will never finish, so every wait needs a deadline. A read that returns zero bytes means the peer closed its side, which is different from an error and must be handled as end of stream.',
          'Without a timeout, a slow client holds a descriptor and a buffer indefinitely, which is how a service runs out of both at once.',
        ],
      },
      {
        heading: 'What to look at when I/O misbehaves',
        paragraphs: [
          'Start from the numbers: descriptor count against the limit, then the state of the sockets. A growing count means a leak; a stable count with growing latency means the bottleneck is downstream or the loop is blocked.',
          '`strace` on a stuck process shows whether it is parked in `read`, `epoll_wait` or `connect`, which separates "waiting for data" from "waiting for the network".',
        ],
      },
    ],
    examples: [
      {
        title: 'The same socket, blocking and not',
        code: `import fcntl, socket

sock = socket.socket()
sock.connect(("example.com", 80))

# blocking: parks this thread until data arrives
data = sock.recv(4096)

# non-blocking: returns immediately, EAGAIN when nothing is ready
flags = fcntl.fcntl(sock.fileno(), fcntl.F_GETFL)
fcntl.fcntl(sock.fileno(), fcntl.F_SETFL, flags | os.O_NONBLOCK)
try:
    data = sock.recv(4096)
except BlockingIOError:
    data = b""          # nothing ready; wait on readiness instead of spinning`,
        note: 'Non-blocking does not mean faster. It means the caller must ask the kernel when the descriptor is ready.',
      },
      {
        title: 'A readiness loop with selectors',
        code: `import selectors, socket

sel = selectors.DefaultSelector()
srv = socket.socket()
srv.bind(("127.0.0.1", 8000))
srv.listen()
srv.setblocking(False)
sel.register(srv, selectors.EVENT_READ, data=None)

while True:
    for key, mask in sel.select(timeout=1.0):      # deadline, never unbounded
        if key.data is None:
            conn, _ = srv.accept()
            conn.setblocking(False)
            sel.register(conn, selectors.EVENT_READ, data=b"")
        else:
            chunk = key.fileobj.recv(4096)
            if not chunk:                          # peer closed
                sel.unregister(key.fileobj)
                key.fileobj.close()
            else:
                key.data += chunk`,
        note: 'One thread, many sockets: register, wait, handle the ready ones, repeat. That is the whole model behind asyncio.',
      },
    ],
    useCases: [
      'A service that hits "too many open files" under load: a descriptor leak on an error path, not a limit to raise.',
      'Ten thousand idle WebSocket connections: one event loop with epoll, not ten thousand threads.',
      'A stuck request: `strace` shows `epoll_wait` (nothing ready) versus `connect` (network handshake pending).',
    ],
    mistakes: [
      {
        mistake: 'Raising `ulimit -n` when a service runs out of descriptors.',
        why: 'The leak keeps leaking, so a higher limit only moves the failure later and makes it bigger.',
        fix: 'Find the descriptor that is opened and never closed, then raise the limit if the workload genuinely needs it.',
      },
      {
        mistake: 'Spinning on a non-blocking read instead of waiting for readiness.',
        why: 'A tight loop burns a core and delays every other task while it waits for data that has not arrived.',
        fix: 'Register the descriptor with `selectors`/`epoll` and wait for readiness with a timeout.',
      },
      {
        mistake: 'Calling a blocking library inside an event loop callback.',
        why: 'The loop is one thread: a blocking call freezes every registered connection, not just the current one.',
        fix: 'Use an async library, or move the blocking call to a thread pool with `run_in_executor`.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write a small server with `selectors` that accepts connections, echoes what it reads, and closes the socket when the peer disconnects. Then open 200 concurrent connections to it and confirm the descriptor count stays proportional to the connections and drops after they close.',
        solution: `import selectors, socket

sel = selectors.DefaultSelector()

def serve(port=8001):
    srv = socket.socket(); srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("127.0.0.1", port)); srv.listen(); srv.setblocking(False)
    sel.register(srv, selectors.EVENT_READ, data=None)
    while True:
        for key, _ in sel.select(timeout=1.0):
            if key.data is None:
                conn, _ = srv.accept(); conn.setblocking(False)
                sel.register(conn, selectors.EVENT_READ, data=None)
            else:
                chunk = key.fileobj.recv(4096)
                if not chunk:
                    sel.unregister(key.fileobj); key.fileobj.close()
                else:
                    key.fileobj.sendall(chunk)

# watch: ls /proc/$(pgrep -f serve)/fd | wc -l`,
        note: 'The count rises with connections and returns to the listener alone after they close. A count that does not fall is a leak.',
      },
      {
        kind: 'debugging',
        prompt: 'A worker handles 500 requests per second and after two hours every open fails with "too many open files", while memory and CPU look normal. Describe the three checks that find the cause.',
        solution: `# 1. count descriptors against the limit
ls -l /proc/$(pgrep -f worker)/fd | wc -l ; ulimit -n

# 2. look at what they are: sockets in CLOSE_WAIT mean the app never closed
ls -l /proc/$(pgrep -f worker)/fd | awk '{print $NF}' | sort | uniq -c | sort -rn | head

# 3. find the path that opens without closing: an error branch missing finally,
#    or a response object whose connection is never released
grep -n "open(\|socket(\|Session(" src/ -r | grep -v "with \|close"`,
        note: 'CLOSE_WAIT piling up is the classic signature: the peer closed, the application never did.',
      },
    ],
    interviewQuestions: [
      'What is a file descriptor, and what does it cost?',
      'What is the difference between non-blocking I/O and asynchronous I/O?',
      'How does epoll differ from select in what it does per call?',
      'Why does one blocking call inside an event loop affect every connection?',
      'What does a recv returning zero bytes mean?',
    ],
    sources: [SRC.manFcntl, SRC.manEpoll, SRC.pySelectors, SRC.pyAsyncio],
  },
];
