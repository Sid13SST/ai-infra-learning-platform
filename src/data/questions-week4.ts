import type { Question } from '../types';
import { SRC } from './curriculum';

const SQL = [SRC.pgSelect.url];
const PG = [SRC.pgIndexes.url, SRC.pgConstraints.url];
const TX = [SRC.pgTxIso.url, SRC.pgMvcc.url];
const TA = [SRC.fastapiTesting.url, SRC.pytestFixtures.url];
const GL = [SRC.gitBook.url, SRC.gitRebase.url];

export const week4Questions: Question[] = [
  // ---- c1-sql ----
  {
    id: 'q-c1-1', topicId: 'c1-sql', kind: 'mcq', difficulty: 2,
    prompt: 'A table has 1,000 orders and 120 of them have a NULL coupon code. What do `count(*)` and `count(coupon_code)` return?',
    choices: [
      { id: 'a', text: '1000 and 880' },
      { id: 'b', text: '1000 and 1000' },
      { id: 'c', text: '880 and 880' },
      { id: 'd', text: '120 and 880' },
    ],
    correct: ['a'],
    explanation: '`count(*)` counts rows, so 1000. `count(column)` counts non-NULL values, so 880. Aggregates skip NULL, which is the usual reason two queries that look equivalent disagree.',
    misconception: 'Assuming count of a column and count of rows are the same thing.',
    hints: ['Does count(column) include NULL?', 'Which one counts rows?'],
    sources: SQL,
  },
  {
    id: 'q-c1-2', topicId: 'c1-sql', kind: 'find-bug', difficulty: 3,
    prompt: 'The query is meant to list every customer with their paid orders, including customers who have none. What is wrong and what does the result look like?',
    code: `SELECT c.id, c.email, o.total
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.status = 'paid';`,
    explanation: 'The WHERE filter runs after the join and removes the NULL-extended rows, so customers with no paid order disappear and the outer join behaves like an inner join. The condition belongs in the ON clause: `LEFT JOIN orders o ON o.customer_id = c.id AND o.status = \'paid\'`.',
    misconception: 'Thinking a LEFT JOIN keeps the left rows whatever the WHERE clause says.',
    hints: ['When does WHERE run relative to the join?', 'What is o.status for a customer with no order?'],
    sources: SQL,
  },
  {
    id: 'q-c1-3', topicId: 'c1-sql', kind: 'scenario', difficulty: 3,
    prompt: 'A revenue dashboard says 4,180 orders for last month; the billing system exported 4,312. The query is `SELECT count(*) FROM orders WHERE created_at >= now() - interval \'30 days\'`. Give two plausible causes and how you would settle it.',
    modelAnswer: 'First, the windows differ: 30 days back from the moment the query ran is not the calendar month, so the two systems are counting different date ranges; use explicit boundaries from the billing period. Second, the billing count may include rows this table does not hold, such as refunds, draft orders or orders from another region, or it may count a different column. Settle it by running both windows side by side with explicit timestamps, then grouping by status to see which rows are in one count and not the other, and comparing `count(*)` with `count(distinct order_id)` to rule out duplicates.',
    rubric: ['Names the window mismatch (rolling 30 days versus calendar month)', 'Names a definitional difference (statuses or tables included)', 'Settles it by comparing counts grouped by status or distinct ids'],
    explanation: 'Two numbers that disagree are usually answering different questions. Aligning the window and the row definition is the fix, not rewriting the query.',
    hints: ['Is "last 30 days" the same as "last month"?', 'Which rows might one system count and the other not?'],
    sources: SQL,
  },

  // ---- c2-pg ----
  {
    id: 'q-c2-1', topicId: 'c2-pg', kind: 'mcq', difficulty: 2,
    prompt: 'Which index type would you use for a containment query on a `jsonb` column, such as `WHERE payload @> \'{"paid": true}\'`?',
    choices: [
      { id: 'a', text: 'GIN' },
      { id: 'b', text: 'BRIN' },
      { id: 'c', text: 'Hash' },
      { id: 'd', text: 'A plain B-tree' },
    ],
    correct: ['a'],
    explanation: 'GIN indexes the elements inside a composite value, which is what containment queries need. B-tree is for scalar comparison and ordering, BRIN for large append-only tables with physical correlation, hash for equality only.',
    misconception: 'Assuming the default B-tree covers every column type.',
    hints: ['Does the query compare one value or look inside a document?', 'Which index type indexes the items inside a value?'],
    sources: PG,
  },
  {
    id: 'q-c2-2', topicId: 'c2-pg', kind: 'find-bug', difficulty: 3,
    prompt: 'Two requests can create the same account at once. What is wrong here, and what does the database need?',
    code: `exists = session.query(User).filter(User.email == email).first()
if exists:
    raise Conflict("email taken")
session.add(User(email=email))
session.commit()`,
    explanation: 'The check and the insert are not atomic: both requests can pass the check before either commits, so a duplicate is created. The database needs a UNIQUE constraint on email, and the application should catch the unique violation and return 409.',
    misconception: 'Believing a check in application code can make a write exclusive.',
    hints: ['What can happen between the SELECT and the COMMIT?', 'What enforces a rule for every writer?'],
    sources: PG,
  },
  {
    id: 'q-c2-3', topicId: 'c2-pg', kind: 'scenario', difficulty: 3,
    prompt: 'A query filtering on `created_at` over the last hour on a 300-million-row append-only events table takes 8 seconds and `EXPLAIN` shows a `Seq Scan`. You add a B-tree index on `created_at`: the query drops to 40 ms, inserts slow down, and the index is 12 GB. Name one alternative, the trade-off, and how you would check the index is being used afterwards.',
    modelAnswer: 'A BRIN index on created_at: it stores min/max per block range, so it is kilobytes to megabytes instead of 12 GB and far cheaper to maintain on inserts. The trade-off is that it only pays off when physical row order correlates with the column, which holds for an append-only table but not for one updated in place, and it is less precise so it may read more pages than a B-tree. Check usage with EXPLAIN (ANALYZE, BUFFERS) to confirm an index scan and with pg_stat_user_indexes to see whether the index is scanned at all.',
    rubric: ['Names BRIN and why it fits an append-only table', 'States the physical-correlation trade-off', 'Checks with EXPLAIN ANALYZE or pg_stat_user_indexes'],
    explanation: 'Index type is a property of the write pattern as much as of the query. BRIN trades precision for size and maintenance cost.',
    hints: ['Which index type is small for append-only data?', 'What does BRIN store per block range?'],
    sources: PG,
  },

  // ---- c3-tx ----
  {
    id: 'q-c3-1', topicId: 'c3-tx', kind: 'mcq', difficulty: 2,
    prompt: 'What is the default transaction isolation level in PostgreSQL, and what does it allow?',
    choices: [
      { id: 'a', text: 'Read Committed: each statement sees a new snapshot, so nonrepeatable and phantom reads are possible' },
      { id: 'b', text: 'Serializable: no anomalies are possible' },
      { id: 'c', text: 'Repeatable Read: one snapshot for the whole transaction' },
      { id: 'd', text: 'Read Uncommitted: dirty reads are possible' },
    ],
    correct: ['a'],
    explanation: 'Read Committed is the default: every statement takes a new snapshot, so two SELECTs in one transaction can see different data. Read Uncommitted is accepted but behaves like Read Committed in PostgreSQL.',
    misconception: 'Assuming the default is Repeatable Read because it sounds safer.',
    hints: ['Which level is documented as the default?', 'When is the snapshot taken at Read Committed?'],
    sources: TX,
  },
  {
    id: 'q-c3-2', topicId: 'c3-tx', kind: 'find-bug', difficulty: 3,
    prompt: 'Two concurrent transfers each move 80 from a balance of 100, and the balance ends at 20. What is wrong, and give the fix that needs no extra round trip.',
    code: `BEGIN;
SELECT balance FROM accounts WHERE id = 1;          -- both read 100
UPDATE accounts SET balance = 100 - 80 WHERE id = 1; -- both write 20
COMMIT;`,
    explanation: 'Under Read Committed each statement has its own snapshot, so both transactions read 100 and both write 20, spending 160 of a 100 balance. The arithmetic belongs in the database with a guard: `UPDATE accounts SET balance = balance - 80 WHERE id = 1 AND balance >= 80`, then check the affected row count. `SELECT ... FOR UPDATE` also works but costs an extra statement.',
    misconception: 'Thinking a transaction alone prevents a lost update.',
    hints: ['What did each transaction read?', 'Where should the subtraction happen?'],
    sources: TX,
  },
  {
    id: 'q-c3-3', topicId: 'c3-tx', kind: 'scenario', difficulty: 3,
    prompt: 'Two workers deadlock every few minutes: one updates `orders` then `order_items`, the other updates `order_items` then `orders`. Explain the mechanism, give the durable fix, and say what the application should do when a deadlock still happens.',
    modelAnswer: 'Each transaction holds the row the other needs, so neither can proceed; PostgreSQL detects the cycle and aborts one with a deadlock error. The durable fix is a single lock order: both workers touch rows in the same sequence, for example orders then order_items by ascending id, and keep transactions short with no external calls while holding locks. When a deadlock still happens the application should retry the whole transaction, because the aborted one changed nothing, and count the retries so a recurring pattern shows up as a metric instead of as a support ticket.',
    rubric: ['Explains the hold-and-wait cycle', 'Fixes it with a consistent lock order', 'Retries the aborted transaction and monitors it'],
    explanation: 'A deadlock is two orderings of the same locks. Retrying hides it; one ordering removes it.',
    hints: ['What is each transaction holding?', 'What would make the two orders identical?'],
    sources: TX,
  },

  // ---- b6-testapi ----
  {
    id: 'q-b6-1', topicId: 'b6-testapi', kind: 'mcq', difficulty: 2,
    prompt: 'What does `app.dependency_overrides[get_session] = get_test_session` do in a test?',
    choices: [
      { id: 'a', text: 'Replaces the session dependency for requests made through the test client, without changing production code' },
      { id: 'b', text: 'Patches the database driver globally' },
      { id: 'c', text: 'Restarts the app with a test configuration file' },
      { id: 'd', text: 'Disables dependency injection for that route' },
    ],
    correct: ['a'],
    explanation: 'Dependencies are functions, so a test can substitute one. That is the seam for swapping the database, the auth user or a clock without touching production code. Clear the overrides afterwards so they do not leak into other tests.',
    misconception: 'Reaching for monkeypatching a module when the framework already has a seam.',
    hints: ['What is a dependency, mechanically?', 'What happens if overrides are never cleared?'],
    sources: TA,
  },
  {
    id: 'q-b6-2', topicId: 'b6-testapi', kind: 'find-bug', difficulty: 3,
    prompt: 'These fixtures make the suite pass locally and fail in CI. What is wrong?',
    code: `@pytest.fixture(scope="session")
def client():
    app.dependency_overrides[get_session] = lambda: SessionLocal()
    with TestClient(app) as c:
        yield c

def test_create(client):
    client.post("/v1/orders", json={"sku": "kb-01", "quantity": 1})`,
    explanation: 'The client is session-scoped and the dependency returns a real session, so rows written by one test are still there for the next. The overrides are also never cleared. Use a function-scoped client with a session that is rolled back at teardown, and clear overrides in a finally block.',
    misconception: 'Assuming a shared client is harmless because the app holds no state.',
    hints: ['Where do the rows go between tests?', 'What scope is the fixture?'],
    sources: TA,
  },
  {
    id: 'q-b6-3', topicId: 'b6-testapi', kind: 'scenario', difficulty: 3,
    prompt: 'Three tests fail in the suite and pass alone, always right after a test that creates an admin user. Nothing in the three tests mentions an admin. Diagnose it and give the fix, plus the check that would have caught it earlier.',
    modelAnswer: 'Shared state leaks from the admin test: either the admin row persists because the database is not rolled back, or an auth dependency override was set and never cleared. Fix by making the client and session function-scoped with a rollback at teardown, clearing `dependency_overrides` in a finally block, and having each test create the data it needs instead of relying on an earlier one. The check that catches it earlier is running the suite in a random or reversed order in CI, which turns an order dependency into a failure on the first run.',
    rubric: ['Names leaked database state or a leaked override', 'Fixes isolation with function-scoped fixtures and rollback', 'Adds a random-order run to CI'],
    explanation: 'A test that depends on what ran before it is testing the order, not the code. Isolation plus random ordering makes that visible immediately.',
    hints: ['What survives between tests?', 'How would you make the dependency appear on the first run?'],
    sources: TA,
  },

  // ---- g1-gitlinux ----
  {
    id: 'q-g1-1', topicId: 'g1-gitlinux', kind: 'mcq', difficulty: 2,
    prompt: 'What does `git rebase origin/main` do to your branch commits?',
    choices: [
      { id: 'a', text: 'Replays them on the new base, creating new commits with new hashes' },
      { id: 'b', text: 'Merges origin/main into your branch with a merge commit' },
      { id: 'c', text: 'Deletes and re-creates the branch' },
      { id: 'd', text: 'Only changes the commit messages' },
    ],
    correct: ['a'],
    explanation: 'A rebase rewrites commits: each one is replayed onto the new base, so the hashes change. That is why it is safe for local cleanup and unsafe for commits other people already pulled.',
    misconception: 'Thinking a rebase preserves commit identity.',
    hints: ['Does a replayed commit keep its hash?', 'Who else has the old hashes?'],
    sources: GL,
  },
  {
    id: 'q-g1-2', topicId: 'g1-gitlinux', kind: 'find-bug', difficulty: 2,
    prompt: 'This deploy script reported success while the migration failed. Why?',
    code: `#!/bin/bash
cd /srv/app
git pull
alembic upgrade head
systemctl restart app
echo "deploy done"`,
    explanation: 'Without `set -e` (or an explicit exit-code check) a failed step is ignored and the next command runs on a broken state, so the script reaches the echo and reports success. Add `set -euo pipefail` so the first failure stops the script with a non-zero exit code.',
    misconception: 'Assuming a shell script stops when a command fails.',
    hints: ['What does a failing command return?', 'Does the next line run anyway?'],
    sources: [SRC.gitBook.url, SRC.manGrep.url],
  },
  {
    id: 'q-g1-3', topicId: 'g1-gitlinux', kind: 'scenario', difficulty: 3,
    prompt: 'A service on a shared box stopped responding right after a deploy. Write the four commands you would run, in order, and say what each answer rules in or out.',
    modelAnswer: 'One: `ps aux | grep -v grep | grep uvicorn` shows whether the process is alive, with which arguments, since when and as which user, which rules in a crash loop or a stale process from an older deploy. Two: `ss -ltnp | grep 8000` shows which pid holds the port, which rules in the case where the new process never bound because an old one still does. Three: `tail -n 100 /var/log/app/error.log` shows what was logged just before it stopped, which points at a config or dependency failure. Four: `echo $?` after the deploy command, or checking its exit status, shows whether the deploy actually succeeded, which rules out a script that continued after a failed step.',
    rubric: ['Checks the process and its arguments', 'Checks the port binding and owning pid', 'Reads the log and verifies the deploy exit status'],
    explanation: 'Each command eliminates a different cause, so the sequence narrows the problem instead of guessing at the code.',
    hints: ['What holds the port if a deploy half-finished?', 'How do you know the deploy command succeeded?'],
    sources: [SRC.manPs.url, SRC.gitBook.url],
  },
];
