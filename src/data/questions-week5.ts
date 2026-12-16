import type { Question } from '../types';
import { SRC } from './curriculum';

const TH = [SRC.pyThreading.url, SRC.pyFutures.url];
const ME = [SRC.pyGc.url, SRC.manProc.url];
const LK = [SRC.pyThreading.url, SRC.manPthreads.url];
const IO = [SRC.pySelectors.url, SRC.manFcntl.url];

export const week5Questions: Question[] = [
  {
    id: 'q-c4-1', topicId: 'c4-proc', kind: 'mcq', difficulty: 2,
    prompt: 'In CPython, what does the Global Interpreter Lock prevent?',
    choices: [
      { id: 'a', text: 'Two threads executing Python bytecode at the same time' },
      { id: 'b', text: 'Two threads waiting on I/O at the same time' },
      { id: 'c', text: 'Two processes sharing memory' },
      { id: 'd', text: 'Threads from accessing shared objects' },
    ],
    correct: ['a'],
    explanation: 'Only one thread executes Python bytecode at a time in CPython. The lock is released around blocking I/O and in many C extensions, which is why threads still help for I/O-bound work and not for CPU-bound work.',
    misconception: 'Thinking the GIL prevents concurrency, when it only prevents parallel bytecode execution.',
    hints: ['What is the lock held around?', 'What happens while a thread waits on a socket?'],
    sources: TH,
  },
  {
    id: 'q-c4-2', topicId: 'c4-proc', kind: 'scenario', difficulty: 3,
    prompt: 'A batch job that compresses 400 large files takes 25 minutes with a 16-thread pool and CPU never goes above 8%. What is happening, and what do you change?',
    modelAnswer: 'The work is CPU-bound Python, so the GIL lets only one thread execute bytecode at a time: the 16 threads take turns on one core, which is why total CPU stays near one core and the wall time barely improves. Change the executor to a process pool sized to the core count (ProcessPoolExecutor with max_workers around 16 or fewer if memory is tight), pass file paths across the boundary and let each worker compress its own file, and keep the result collection in the parent. Verify by watching CPU reach the core count and the wall time fall proportionally.',
    rubric: ['Names the GIL as the reason threads do not scale', 'Moves to a process pool sized to cores', 'Verifies with CPU utilisation and wall time'],
    explanation: 'Threads help when the work waits. Compression in Python is compute, so the parallelism has to come from separate interpreters.',
    hints: ['How much CPU was the job using?', 'Which executor gives real parallelism in CPython?'],
    sources: TH,
  },
  {
    id: 'q-c5-1', topicId: 'c5-mem', kind: 'mcq', difficulty: 2,
    prompt: 'A Python service holds a dict cache with no size limit. What does it do to memory over a day of traffic?',
    choices: [
      { id: 'a', text: 'Grows with the number of distinct keys, which is a leak with a friendly name' },
      { id: 'b', text: 'Stays flat because Python frees unused entries' },
      { id: 'c', text: 'Grows only until the next garbage collection' },
      { id: 'd', text: 'Shrinks as entries are reused' },
    ],
    correct: ['a'],
    explanation: 'Every distinct key stays reachable, so the cache holds one object per key forever. Reference counting never frees a reachable object, and the cycle collector only frees unreachable ones.',
    misconception: 'Assuming the garbage collector cleans up anything that is no longer needed.',
    hints: ['What keeps an entry alive?', 'Does the collector free reachable objects?'],
    sources: ME,
  },
  {
    id: 'q-c5-2', topicId: 'c5-mem', kind: 'scenario', difficulty: 3,
    prompt: 'RSS climbs all day while a heap profiler shows a flat live set, and the container is eventually OOM-killed. Give two plausible causes and the check that separates them.',
    modelAnswer: 'First, the growth may be outside the Python heap: memory mapped files or buffers never unmapped, or a C extension allocating outside tracemalloc. Second, the growth may be a child process, since the container limit counts every process in the cgroup. Separate them with /proc/<pid>/smaps to see which mapping grows, and by comparing the cgroup memory with the sum of the processes inside it. If the heap is genuinely flat and the cgroup grows, the leak is in a mapping or a child, not in Python objects.',
    rubric: ['Names mapped memory or a child process as a cause', 'Uses smaps or cgroup totals to separate them', 'Concludes from evidence rather than guessing'],
    explanation: 'A flat live set rules out Python objects. What remains is memory the interpreter maps or another process the container counts.',
    hints: ['What else does a container limit count?', 'Which file shows resident memory per mapping?'],
    sources: ME,
  },
  {
    id: 'q-c6-1', topicId: 'c6-locks', kind: 'mcq', difficulty: 2,
    prompt: 'Which change removes a deadlock rather than hiding it?',
    choices: [
      { id: 'a', text: 'Acquiring locks in one global order on every code path' },
      { id: 'b', text: 'Adding a longer lock timeout' },
      { id: 'c', text: 'Catching the deadlock error and retrying' },
      { id: 'd', text: 'Using more threads so one always gets through' },
    ],
    correct: ['a'],
    explanation: 'A deadlock needs a circular wait. One global lock order removes the cycle, so the condition cannot form. Timeouts and retries turn the hang into an error but leave the cycle in place.',
    misconception: 'Believing a retry is a fix for a structural lock ordering bug.',
    hints: ['Which of the four deadlock conditions are you removing?', 'Does a timeout change the lock order?'],
    sources: LK,
  },
  {
    id: 'q-c6-2', topicId: 'c6-locks', kind: 'scenario', difficulty: 3,
    prompt: 'Two workers take the same two row locks in opposite order and the service hangs for 30 seconds at a time. Name the two changes you make and what each one fixes.',
    modelAnswer: 'One: a single global lock order, for example always the lower id first, applied by both workers, which removes the circular wait so the deadlock cannot form. Two: shrink the critical section so no network call happens while a lock is held, which removes the long hold that turns a brief conflict into a 30-second hang. Together the ordering removes the bug and the shorter critical section removes the blast radius; the 30 seconds was a lock timeout expiring, not the cause.',
    rubric: ['Fixes ordering across both paths', 'Moves external calls outside the lock', 'Identifies the 30s as a timeout rather than the cause'],
    explanation: 'A recurring hang of exactly the timeout duration is a deadlock being cut short by a timeout, not a slow query.',
    hints: ['Why exactly 30 seconds?', 'What must both workers agree on?'],
    sources: LK,
  },
  {
    id: 'q-c7-1', topicId: 'c7-io', kind: 'mcq', difficulty: 2,
    prompt: 'What does `epoll` give an event loop that a blocking read per connection does not?',
    choices: [
      { id: 'a', text: 'Readiness for many descriptors from one call, without a thread each' },
      { id: 'b', text: 'Faster data transfer on each socket' },
      { id: 'c', text: 'Automatic retransmission of lost data' },
      { id: 'd', text: 'Encryption of the stream' },
    ],
    correct: ['a'],
    explanation: 'Readiness notification lets one thread wait on thousands of descriptors and handle only the ones that can make progress. Throughput per socket is unchanged; what changes is how many connections one thread can serve.',
    misconception: 'Confusing readiness notification with higher throughput.',
    hints: ['How many threads does one event loop use?', 'What does the kernel return from epoll_wait?'],
    sources: IO,
  },
  {
    id: 'q-c7-2', topicId: 'c7-io', kind: 'scenario', difficulty: 3,
    prompt: 'A worker hits "too many open files" every two hours while CPU and memory look normal. Give three checks in order and what each one tells you.',
    modelAnswer: 'One: compare the descriptor count against the limit with `ls -l /proc/<pid>/fd | wc -l` and `ulimit -n`, which tells you how close to the ceiling the process is and how fast it grows. Two: group the descriptors by target and look for sockets in CLOSE_WAIT, which tells you whether the process is failing to close connections the peer already closed. Three: find the code path that opens without closing, typically an error branch missing a finally or a response object whose connection is never released. The fix is closing on every path, not raising the limit.',
    rubric: ['Counts descriptors against the limit', 'Looks for CLOSE_WAIT as the signature', 'Finds and fixes the path that does not close'],
    explanation: 'A count that only rises under traffic is a leak on an error path. Raising the limit moves the failure, it does not remove it.',
    hints: ['Which socket state means the peer closed and you did not?', 'What happens to a descriptor opened before an exception?'],
    sources: IO,
  },
];
