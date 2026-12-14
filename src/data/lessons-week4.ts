import type { Lesson } from '../types';
import { SRC } from './curriculum';

export const week4Lessons: Lesson[] = [
  {
    topicId: 'c1-sql',
    objectives: [
      'Read a SELECT by its logical order of evaluation, not its written order',
      'Choose the join type that matches the question being asked',
      'Explain how NULL behaves inside aggregates and filters',
      'Read an execution plan well enough to see a missing index',
    ],
    sections: [
      {
        heading: 'A SELECT is evaluated in a different order than it is written',
        paragraphs: [
          'The clauses are written `SELECT ... FROM ... WHERE ... GROUP BY ... HAVING ... ORDER BY ... LIMIT`, but they are evaluated as: `FROM` and joins first, then `WHERE`, then `GROUP BY`, then `HAVING`, then `SELECT`, then `DISTINCT`, then `ORDER BY`, then `LIMIT` and `OFFSET`.',
          'That order explains two rules that otherwise look arbitrary: `WHERE` cannot use an aggregate because grouping has not happened yet, and `ORDER BY` can use a column alias because `SELECT` has already run.',
        ],
        bullets: [
          '`WHERE` filters rows; `HAVING` filters groups.',
          '`LIMIT` without `ORDER BY` returns an arbitrary set of rows, not the "first" ones.',
          '`OFFSET` still walks the skipped rows, so deep pages cost more than shallow ones.',
        ],
      },
      {
        heading: 'Joins answer different questions',
        paragraphs: [
          '`INNER JOIN` keeps rows that match on both sides. `LEFT JOIN` keeps every row of the left table and fills the right side with NULLs where nothing matched. `RIGHT JOIN` is the mirror, and `FULL JOIN` keeps unmatched rows from both sides.',
          'The common bug is filtering the right-hand table in the `WHERE` clause of a `LEFT JOIN`: `WHERE b.status = \'paid\'` removes the NULL rows, which silently turns the outer join into an inner join. Put that condition in the join\'s `ON` clause instead.',
        ],
      },
      {
        heading: 'NULL is "unknown", not "empty"',
        paragraphs: [
          '`NULL = NULL` is not true, it is unknown, so a comparison with NULL never selects the row. Use `IS NULL` and `IS NOT NULL`.',
          'Aggregates skip NULL: `count(*)` counts rows, `count(column)` counts non-NULL values, and `avg` divides by the non-NULL count. Two queries that look equivalent can therefore return different numbers, and the difference is the NULLs.',
        ],
        bullets: [
          '`coalesce(x, 0)` substitutes a value where NULL is not acceptable.',
          '`count(*)` versus `count(col)` is the first thing to check when a dashboard number looks wrong.',
          '`NOT IN (subquery)` returns nothing if the subquery yields a NULL; `NOT EXISTS` does not have that trap.',
        ],
      },
      {
        heading: 'Grouping, and the columns you must group by',
        paragraphs: [
          'Every column in the `SELECT` list that is not inside an aggregate must appear in `GROUP BY`. PostgreSQL enforces this, because otherwise the value for the group would be arbitrary.',
          '`HAVING` is the filter for the grouped result: "customers with more than three orders" is a `HAVING count(*) > 3`, while "customers in India" is a `WHERE country = \'IN\'`.',
        ],
      },
      {
        heading: 'Reading the plan',
        paragraphs: [
          '`EXPLAIN` shows the plan the planner chose; `EXPLAIN ANALYZE` runs the query and shows the actual rows and time per node. The number to look at first is the estimated versus actual row count: a large gap is usually stale statistics, and a `Seq Scan` on a large table with a selective filter is usually a missing index.',
          'A nested loop is right for a few rows and wrong for many; a hash join is right for large unsorted sets. You do not need to memorise the planner, only to notice which node is doing the most work.',
        ],
      },
    ],
    examples: [
      {
        title: 'The outer join that became an inner join',
        code: `-- intended: every customer, with their paid orders if any
SELECT c.id, c.email, o.total
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.status = 'paid';      -- wrong: drops customers with no paid order

-- correct: the condition belongs on the join
SELECT c.id, c.email, o.total
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid';`,
        note: 'Filtering the right side after the join removes exactly the NULL rows the outer join was added to keep.',
      },
      {
        title: 'Two counts that disagree',
        code: `-- 1,000 orders, 120 of them with no coupon
SELECT count(*)            FROM orders;   -- 1000
SELECT count(coupon_code)  FROM orders;   -- 880  (NULLs skipped)
SELECT count(DISTINCT customer_id) FROM orders;

-- revenue by day, only days with more than 50 orders
SELECT date_trunc('day', created_at) AS day,
       sum(total) AS revenue,
       count(*)   AS orders
FROM orders
WHERE created_at >= now() - interval '30 days'
GROUP BY 1
HAVING count(*) > 50
ORDER BY day DESC;`,
        note: '`WHERE` filters rows before grouping, `HAVING` filters the groups after. Mixing them up changes the answer.',
      },
    ],
    useCases: [
      'A dashboard number that disagrees with the billing system: usually `count(*)` where `count(column)` was meant, or the reverse.',
      'A "customers with no orders" report: a `LEFT JOIN` with `WHERE o.id IS NULL`, which is the standard anti-join.',
      'A slow list endpoint: `EXPLAIN ANALYZE` shows a sequential scan on a filtered column, which is the index you are missing.',
    ],
    mistakes: [
      {
        mistake: 'Filtering the right table of a `LEFT JOIN` in `WHERE`.',
        why: 'The filter removes the NULL-extended rows, so the outer join behaves like an inner join and customers without matches disappear.',
        fix: 'Move the condition into the `ON` clause, or test for NULL deliberately.',
      },
      {
        mistake: 'Comparing a nullable column with `= NULL`.',
        why: 'The comparison evaluates to unknown, never true, so no row matches and the query returns an empty result without an error.',
        fix: 'Use `IS NULL` / `IS NOT NULL`, and `coalesce` where a default is wanted.',
      },
      {
        mistake: 'Selecting a non-aggregated column that is not in `GROUP BY`.',
        why: 'PostgreSQL rejects it, and in engines that allow it the value is arbitrary: the result looks plausible and is wrong.',
        fix: 'Group by every non-aggregated column, or aggregate it explicitly.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Given `customers(id, email, country)` and `orders(id, customer_id, total, status, created_at)`, write three queries: revenue per country for paid orders in the last 30 days; customers with no paid orders; and the top 10 customers by paid revenue, including customers with zero revenue.',
        solution: `-- 1. revenue per country, paid, last 30 days
SELECT c.country, sum(o.total) AS revenue
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.status = 'paid' AND o.created_at >= now() - interval '30 days'
GROUP BY c.country
ORDER BY revenue DESC;

-- 2. customers with no paid orders (anti-join)
SELECT c.id, c.email
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid'
WHERE o.id IS NULL;

-- 3. top 10 by paid revenue, keeping zero-revenue customers
SELECT c.id, c.email, coalesce(sum(o.total), 0) AS revenue
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid'
GROUP BY c.id, c.email
ORDER BY revenue DESC
LIMIT 10;`,
        note: 'Query 3 needs the filter in the `ON` clause and `coalesce`; without either, the zero-revenue customers vanish.',
      },
      {
        kind: 'debugging',
        prompt: 'A list endpoint that returns the latest 20 orders takes 40 ms when the table has 10,000 rows and 3 seconds at 2 million. `EXPLAIN ANALYZE` shows a `Seq Scan` with 2,000,000 rows removed by the filter. What do you add, and what would you check before adding it?',
        solution: `-- the plan is scanning everything to find the newest rows
CREATE INDEX CONCURRENTLY idx_orders_created_at_id
  ON orders (created_at DESC, id DESC);

-- before adding it: check the filter and ORDER BY match the index column order,
-- check the index is not already covered by another one, and check write volume:
-- every index adds cost to inserts and updates`,
        note: 'The index has to match the sort and the filter. Adding one on the wrong column leaves the sequential scan exactly where it was.',
      },
    ],
    interviewQuestions: [
      'In what order are the clauses of a SELECT evaluated, and why does that matter for `WHERE` versus `HAVING`?',
      'What is the difference between `count(*)` and `count(column)`?',
      'Why can a `LEFT JOIN` return fewer rows than expected?',
      'What does `EXPLAIN ANALYZE` tell you that `EXPLAIN` does not?',
      'When does a deep `OFFSET` become slow, and what do you use instead?',
    ],
    sources: [SRC.pgSelect, SRC.pg],
  },
  {
    topicId: 'c2-pg',
    objectives: [
      'Choose constraints that make bad rows impossible',
      'Pick an index type and column order that matches the query',
      'Explain what an index costs on writes',
      'Read `EXPLAIN` to decide whether an index is being used',
    ],
    sections: [
      {
        heading: 'Constraints are the schema doing the work',
        paragraphs: [
          '`NOT NULL`, `UNIQUE`, `PRIMARY KEY`, `FOREIGN KEY` and `CHECK` are enforced by the database for every writer, including the script someone runs at 2 a.m. Application validation is a convenience; the constraint is the guarantee.',
          'A foreign key also documents the relationship and prevents orphan rows. `ON DELETE` decides what happens to children: `RESTRICT` refuses, `CASCADE` deletes them, `SET NULL` keeps them without a parent.',
        ],
        bullets: [
          'A unique constraint creates an index, so it also speeds up lookups on that column.',
          'A `CHECK` constraint is the right place for "quantity > 0".',
          'A partial unique index enforces uniqueness only where it applies, such as one active subscription per user.',
        ],
      },
      {
        heading: 'Normalise for correctness, denormalise on purpose',
        paragraphs: [
          'Normalisation removes duplication so one fact lives in one row. The practical version for backend work: a customer\'s email belongs in `customers`, not copied into every `orders` row.',
          'Denormalisation is a performance decision with a maintenance cost: a cached total, a counter column, a duplicated name. Every denormalised field needs an owner and a way to be rebuilt, or it drifts and becomes a lie.',
        ],
      },
      {
        heading: 'Index types: match the index to the question',
        paragraphs: [
          'The default B-tree handles equality, ranges and ordering, which covers most lookups and every `ORDER BY` you are likely to index. GIN is for values that contain many items, such as arrays, `jsonb` and full-text search. BRIN is for very large append-only tables where the physical order correlates with the column, and it is tiny compared with a B-tree. Hash indexes are for equality only.',
          'Choosing the type is the second decision. The first is whether the query filters or sorts on that column at all.',
        ],
      },
      {
        heading: 'Column order and partial indexes',
        paragraphs: [
          'A multicolumn index can be used when the query constrains the leading columns. An index on `(customer_id, created_at)` serves `WHERE customer_id = ? ORDER BY created_at`, but not a query that filters only on `created_at`.',
          'A partial index covers a hot subset: `WHERE status = \'pending\'` on an orders table indexes the small working set instead of millions of finished rows. A covering index with `INCLUDE` adds payload columns so a lookup can be answered from the index alone.',
        ],
        bullets: [
          'Equality columns first, then the range or sort column.',
          '`CREATE INDEX CONCURRENTLY` avoids blocking writes while it builds.',
          'An index on a low-cardinality column alone is usually not worth its write cost.',
        ],
      },
      {
        heading: 'What an index costs',
        paragraphs: [
          'Every index is another structure to update on insert, update and delete, and another thing to store and back up. On a write-heavy table, six indexes can halve throughput compared with two.',
          'So an index is added for a query you have measured, and removed when nothing uses it. `pg_stat_user_indexes` reports how often each index has been scanned, which is the evidence for both decisions.',
        ],
      },
    ],
    examples: [
      {
        title: 'A constraint that replaces a race in application code',
        code: `-- the application checks first, then inserts: two requests can both pass the check
SELECT 1 FROM users WHERE email = 'a@b.com';   -- no row
INSERT INTO users (email) VALUES ('a@b.com');  -- second request inserts a duplicate

-- the database makes the duplicate impossible
ALTER TABLE users ADD CONSTRAINT users_email_key UNIQUE (email);
-- the second insert now fails with a unique violation, which the app maps to 409

-- partial unique index: one active subscription per user
CREATE UNIQUE INDEX one_active_sub_per_user
  ON subscriptions (user_id)
  WHERE status = 'active';`,
        note: 'A check in the application cannot be atomic with the insert. A unique constraint can.',
      },
      {
        title: 'Index for the query you actually run',
        code: `-- query: recent orders for one customer
SELECT id, total, created_at
FROM orders
WHERE customer_id = $1
ORDER BY created_at DESC
LIMIT 20;

-- index that serves the filter and the sort, with payload for an index-only scan
CREATE INDEX CONCURRENTLY idx_orders_customer_recent
  ON orders (customer_id, created_at DESC)
  INCLUDE (total);

-- check it is used
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, total, created_at FROM orders
WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 20;`,
        note: 'Column order follows the query: equality first, then the sort. `INCLUDE` saves the heap fetch when the columns are small.',
      },
    ],
    useCases: [
      'A signup endpoint that must not create two accounts for one email: a unique constraint, not an application check.',
      'A jobs table where workers poll for pending rows: a partial index on `status = \'pending\'` keeps the working set small.',
      'A large append-only events table filtered by time: BRIN on the timestamp is far smaller than a B-tree and good enough.',
    ],
    mistakes: [
      {
        mistake: 'Checking for a duplicate in the application, then inserting.',
        why: 'Two concurrent requests can both pass the check before either inserts, so the duplicate is created anyway.',
        fix: 'Add a unique constraint and handle the violation as a `409`.',
      },
      {
        mistake: 'Adding an index on every column that appears in a `WHERE`.',
        why: 'Each index costs write throughput and storage, and most of them are never chosen by the planner.',
        fix: 'Index for the queries you have measured, in the column order they use, and remove indexes that are never scanned.',
      },
      {
        mistake: 'Putting the sort column first in a multicolumn index.',
        why: 'The leading column decides whether the index can be used at all for an equality filter, so the wrong order leaves the query on a sequential scan.',
        fix: 'Equality columns first, then the range or sort column.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'For a `subscriptions(id, user_id, plan, status, started_at, cancelled_at)` table, write the constraints and indexes you would add: one active subscription per user, a valid status, a foreign key to `users`, and the index that serves "the user\'s active subscription". Then explain which one prevents a race.',
        solution: `CREATE TABLE subscriptions (
  id           bigserial PRIMARY KEY,
  user_id      bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan         text   NOT NULL,
  status       text   NOT NULL CHECK (status IN ('active','cancelled','past_due')),
  started_at   timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz
);

CREATE UNIQUE INDEX one_active_sub_per_user
  ON subscriptions (user_id) WHERE status = 'active';

-- the partial unique index prevents the race: two concurrent inserts with
-- status 'active' for one user cannot both commit`,
        note: 'The `CHECK` blocks bad statuses, the foreign key blocks orphans, and the partial unique index blocks the duplicate active row.',
      },
      {
        kind: 'debugging',
        prompt: 'A query filters on `created_at` over the last hour on a 300-million-row events table and takes 8 seconds. `EXPLAIN` shows a `Seq Scan`. You add a B-tree index on `created_at`; the query is now 40 ms but inserts slow down and the index is 12 GB. Name one alternative and the trade-off.',
        solution: `CREATE INDEX CONCURRENTLY idx_events_created_brin
  ON events USING brin (created_at);

-- BRIN stores min/max per block range: kilobytes to megabytes instead of 12 GB,
-- and far cheaper to maintain on inserts. The trade-off is that it only pays
-- off when the physical row order correlates with created_at, which it does
-- for an append-only table but not for one that is updated in place.`,
        note: 'The right index type is a property of the table\'s write pattern, not only of the query.',
      },
    ],
    interviewQuestions: [
      'Why is a unique constraint better than a duplicate check in application code?',
      'Which index type would you use for a `jsonb` containment query, and why?',
      'How does column order in a multicolumn index decide whether it can be used?',
      'What does a partial index buy you, and what does it cost?',
      'How do you find out whether an index is actually being used?',
    ],
    sources: [SRC.pgConstraints, SRC.pgIndexes, SRC.pgCreateIndex],
  },
  {
    topicId: 'c3-tx',
    objectives: [
      'State what ACID guarantees and what it does not',
      'Name the anomalies each isolation level prevents in PostgreSQL',
      'Explain why Repeatable Read and Serializable need retry logic',
      'Recognise a deadlock and a lock-ordering fix',
    ],
    sections: [
      {
        heading: 'ACID, precisely',
        paragraphs: [
          'Atomicity: a transaction either commits completely or not at all. Consistency: constraints hold at commit. Isolation: concurrent transactions do not see each other\'s partial work beyond the level you chose. Durability: a committed transaction survives a crash.',
          'The one that is a dial rather than a guarantee is isolation. PostgreSQL lets you choose the level per transaction, and the level decides which concurrency anomalies are possible.',
        ],
      },
      {
        heading: 'The isolation levels and the anomalies they allow',
        paragraphs: [
          'The standard defines four levels by the anomalies they forbid. A dirty read is reading uncommitted data. A nonrepeatable read is re-reading a row and finding it changed. A phantom read is re-running a query and finding the set of rows changed. A serialization anomaly is a committed outcome no serial order could produce.',
          'PostgreSQL implements three distinct levels: Read Uncommitted behaves like Read Committed, Read Committed is the default, Repeatable Read is stronger than the standard requires and does not allow phantom reads, and Serializable adds monitoring for serialization anomalies.',
        ],
        bullets: [
          'Read Committed: each statement sees a new snapshot; nonrepeatable and phantom reads are possible.',
          'Repeatable Read: the snapshot is taken at the first statement, so repeated reads agree.',
          'Serializable: like Repeatable Read plus detection of read/write dependencies that could break serialisability.',
        ],
      },
      {
        heading: 'Read Committed is the default, and it is per statement',
        paragraphs: [
          'Under Read Committed, two `SELECT`s in one transaction can see different data if another transaction commits in between. That is fine for independent reads and wrong for a read-then-write decision made from the first read.',
          'The fix is either a stronger isolation level or an explicit lock: `SELECT ... FOR UPDATE` makes the second transaction wait for the first, then re-read the updated row.',
        ],
      },
      {
        heading: 'Serialization failures are normal, so retry',
        paragraphs: [
          'Repeatable Read and Serializable can abort a transaction with a serialization failure (`SQLSTATE 40001`, "could not serialize access due to concurrent update"). That is the mechanism working: it refused an outcome that could not have happened serially.',
          'Applications using those levels must retry the whole transaction from the beginning. The retry is safe because the failed transaction changed nothing. Without retry logic, a stronger isolation level turns into random user-visible errors.',
        ],
      },
      {
        heading: 'Locks and deadlocks',
        paragraphs: [
          'Row locks taken by `UPDATE` or `SELECT FOR UPDATE` are held until the transaction ends. A deadlock is two transactions each holding what the other needs; PostgreSQL detects it and aborts one with a deadlock error.',
          'The durable fix is lock ordering: always touch rows in the same order, for example by ascending id, so two transactions cannot each hold what the other wants. Keeping transactions short reduces the window as well.',
        ],
      },
    ],
    examples: [
      {
        title: 'The read-then-write that Read Committed does not protect',
        code: `-- both sessions run this, one after the other
BEGIN;
SELECT balance FROM accounts WHERE id = 1;        -- both see 100
UPDATE accounts SET balance = 100 - 80 WHERE id = 1;  -- both write 20
COMMIT;
-- result: 20, and 80 was spent twice

-- fix 1: lock the row before deciding
BEGIN;
SELECT balance FROM accounts WHERE id = 1 FOR UPDATE;
UPDATE accounts SET balance = balance - 80 WHERE id = 1;
COMMIT;

-- fix 2: do the check in the UPDATE itself
UPDATE accounts SET balance = balance - 80 WHERE id = 1 AND balance >= 80;
-- then check the affected row count: 0 rows means the guard failed`,
        note: 'The arithmetic version needs no read at all, which removes the race instead of serialising it.',
      },
      {
        title: 'A transaction that must be retried',
        code: `BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT sum(value) FROM mytab WHERE class = 1;   -- 30
INSERT INTO mytab (class, value) VALUES (2, 30);
COMMIT;
-- ERROR: could not serialize access due to concurrent update  (SQLSTATE 40001)

# the application retries the whole transaction:
for attempt in range(3):
    try:
        with conn.transaction():
            run_transfer()
        break
    except SerializationFailure:      # 40001
        continue`,
        note: 'The aborted transaction left no changes, so the retry starts from a clean state. Retry the transaction, not the statement.',
      },
    ],
    useCases: [
      'A wallet debit: the balance check and the decrement must be one atomic decision, either via `FOR UPDATE` or a guarded `UPDATE`.',
      'A report that reads several tables: `REPEATABLE READ` gives one consistent snapshot for the whole report.',
      'A booking system with a rule that must hold across rows: `SERIALIZABLE` plus retry logic, instead of inventing application locks.',
    ],
    mistakes: [
      {
        mistake: 'Reading a value, deciding in application code, then writing it back without a lock.',
        why: 'Under Read Committed another transaction can change the row between the read and the write, so the decision is based on stale data.',
        fix: 'Use `SELECT ... FOR UPDATE`, a guarded `UPDATE` with a `WHERE` condition, or a stronger isolation level.',
      },
      {
        mistake: 'Using Repeatable Read or Serializable with no retry on serialization failure.',
        why: 'Both levels can abort a transaction by design; without a retry, a legitimate conflict becomes an error shown to the user.',
        fix: 'Wrap the transaction in a retry loop that catches `SQLSTATE 40001` and re-runs from the start.',
      },
      {
        mistake: 'Holding a transaction open while calling an external service.',
        why: 'Locks stay held for the duration of the network call, so unrelated requests queue behind it and time out.',
        fix: 'Do the external call outside the transaction, or record an intent row and process it in a worker.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write the SQL for a safe debit of 80 from account 1 that fails when the balance is below 80, using a guarded `UPDATE`. Then write the same operation with `SELECT ... FOR UPDATE`, and say which one you would ship and why.',
        solution: `-- guarded update: no separate read, no race
UPDATE accounts
SET balance = balance - 80
WHERE id = 1 AND balance >= 80;
-- affected rows: 1 means debited, 0 means insufficient funds

-- explicit lock: two statements, decision in the application
BEGIN;
SELECT balance FROM accounts WHERE id = 1 FOR UPDATE;
-- if balance < 80: ROLLBACK and return 409
UPDATE accounts SET balance = balance - 80 WHERE id = 1;
COMMIT;

-- ship the guarded update: one round trip, no window between read and write`,
        note: 'The version with fewer steps is the version with fewer races.',
      },
      {
        kind: 'debugging',
        prompt: 'Two workers deadlock every few minutes. One updates `orders` then `order_items`; the other updates `order_items` then `orders`. Give the immediate fix and the durable one.',
        solution: `-- immediate: PostgreSQL aborts one transaction; make the application retry it
-- durable: fix the lock order so both workers touch rows in the same sequence
BEGIN;
UPDATE orders SET status = 'paid' WHERE id = 42;
UPDATE order_items SET shipped = true WHERE order_id = 42;
COMMIT;
-- and keep the transaction short: no external calls while holding the locks`,
        note: 'A deadlock is a symptom of two orderings. Retrying hides it; one ordering removes it.',
      },
    ],
    interviewQuestions: [
      'What does each of the four ACID properties actually guarantee?',
      'Which anomalies can Read Committed allow, and which does Repeatable Read prevent in PostgreSQL?',
      'Why does Serializable require retry logic in the application?',
      'What is the difference between `SELECT ... FOR UPDATE` and a plain `SELECT`?',
      'How do you avoid a deadlock between two workers?',
    ],
    sources: [SRC.pgTxIso, SRC.pgMvcc],
  },
  {
    topicId: 'b6-testapi',
    objectives: [
      'Test a FastAPI app through `TestClient` without starting a server',
      'Isolate the database per test so order never matters',
      'Override dependencies to swap the database and the auth layer',
      'Decide what to assert: status, contract, side effects',
    ],
    sections: [
      {
        heading: '`TestClient` calls the app in-process',
        paragraphs: [
          '`TestClient` wraps the ASGI app and speaks HTTP to it without a network or a running server, so tests are fast and there is no port to manage. It is built on `httpx`, which has to be installed.',
          'Because it goes through the same routing, validation and serialisation as production, it tests the contract rather than the function: a missing field produces the same `422` a client would see.',
        ],
      },
      {
        heading: 'One app, one client, one database per test',
        paragraphs: [
          'A module-scoped client shared across tests is fine only if the app holds no mutable state. The database is the usual leak: rows written by one test change the result of the next.',
          'Three workable strategies: wrap each test in a transaction and roll it back, create a fresh schema per session and truncate between tests, or give each test its own database. The first is fastest and the one most teams use.',
        ],
        bullets: [
          'A function-scoped fixture that yields a session and rolls back is the usual pattern.',
          'Seed only what the test needs; shared fixtures with rich data hide dependencies.',
          'Never point tests at the development database.',
        ],
      },
      {
        heading: '`dependency_overrides` swaps the outside world',
        paragraphs: [
          'The app\'s session dependency is a function, so a test can replace it with one that returns a test session. `app.dependency_overrides[get_session] = get_test_session` does that without touching production code.',
          'The same mechanism swaps an auth dependency for a fake user, which is how you test an authorised route without minting a real token, and how you test the unauthorised path by overriding with a user that lacks the role.',
        ],
      },
      {
        heading: 'What to assert',
        paragraphs: [
          'Assert the status code, then the parts of the body the client depends on, then the side effect in the database. A test that asserts only "200" passes when the handler returns the wrong data.',
          'Assert the error envelope for the failure cases too, because that is the contract clients parse when something goes wrong.',
        ],
        bullets: [
          'Status and `error.code` for each documented failure.',
          'The response model fields, not the whole body, so added fields do not break tests.',
          'The row that should exist, or should not, after the call.',
        ],
      },
      {
        heading: 'Fixtures, and the scope trap',
        paragraphs: [
          'A fixture with function scope is built per test and is the safe default. Session scope is for expensive read-only setup. A session-scoped fixture that a test mutates is the classic cause of "passes alone, fails in the suite".',
          'For anything that touches process state such as environment variables, use `monkeypatch`, which undoes the change at teardown.',
        ],
      },
    ],
    examples: [
      {
        title: 'A client, a rolled-back session and an overridden dependency',
        code: `import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.db import get_session

@pytest.fixture
def session():
    conn = engine.connect()
    tx = conn.begin()
    s = Session(bind=conn)
    try:
        yield s
    finally:
        s.close()
        tx.rollback()          # every test leaves no rows behind
        conn.close()

@pytest.fixture
def client(session):
    app.dependency_overrides[get_session] = lambda: session
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()

def test_create_order(client):
    r = client.post("/v1/orders", json={"sku": "kb-01", "quantity": 2})
    assert r.status_code == 201
    body = r.json()
    assert body["sku"] == "kb-01"
    assert body["id"]`,
        note: 'The override is the seam: production code never learns that it is under test, and the rollback keeps tests independent.',
      },
      {
        title: 'Testing the failure contract, not only the happy path',
        code: `def test_quantity_must_be_positive(client):
    r = client.post("/v1/orders", json={"sku": "kb-01", "quantity": -1})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "invalid_request"

def test_missing_order_is_404(client):
    r = client.get("/v1/orders/does-not-exist")
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "not_found"
    assert "Traceback" not in r.text

def test_requires_auth(client):
    app.dependency_overrides[current_user] = lambda: None
    r = client.get("/v1/orders")
    assert r.status_code == 401`,
        note: 'Each test names one behaviour of the contract. A failure tells you which promise broke.',
      },
    ],
    useCases: [
      'A CI pipeline that runs the whole API test suite in seconds because nothing binds a port.',
      'An authorised endpoint tested without a real token: override the user dependency with a fixture.',
      'A regression test for a duplicate create: assert the second call returns `409` and only one row exists.',
    ],
    mistakes: [
      {
        mistake: 'Sharing one session-scoped database fixture that tests write to.',
        why: 'Rows leak between tests, so results depend on execution order and the suite fails in CI in a different order than locally.',
        fix: 'Roll back per test, or truncate between tests, and keep fixtures function-scoped unless they are read-only.',
      },
      {
        mistake: 'Asserting on the whole response body.',
        why: 'Any added field breaks every test, so the tests resist the additive changes the API is allowed to make.',
        fix: 'Assert on the fields the contract names, and on the status and error code for failures.',
      },
      {
        mistake: 'Testing against the development database.',
        why: 'Tests depend on data that only exists on one machine, and a bad test can destroy real data.',
        fix: 'Point tests at a dedicated database or schema, created and torn down by fixtures.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write fixtures that give each test a client and a session rolled back at teardown, then three tests for `POST /v1/orders`: a valid create returning `201` with an id, a negative quantity returning `422`, and a duplicate idempotency key returning the same body with `Idempotency-Replayed: true`.',
        solution: `@pytest.fixture
def client(session):
    app.dependency_overrides[get_session] = lambda: session
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()

def test_create_ok(client):
    r = client.post("/v1/orders", json={"sku": "kb-01", "quantity": 1})
    assert r.status_code == 201 and r.json()["id"]

def test_negative_quantity(client):
    r = client.post("/v1/orders", json={"sku": "kb-01", "quantity": -1})
    assert r.status_code == 422

def test_idempotent_replay(client):
    headers = {"Idempotency-Key": "k-1"}
    first = client.post("/v1/orders", json={"sku": "kb-01", "quantity": 1}, headers=headers)
    again = client.post("/v1/orders", json={"sku": "kb-01", "quantity": 1}, headers=headers)
    assert first.status_code == again.status_code == 201
    assert first.json() == again.json()
    assert again.headers["idempotency-replayed"] == "true"`,
        note: 'The replay test is the one that proves the guarantee; the other two prove the validation.',
      },
      {
        kind: 'debugging',
        prompt: 'The suite passes locally and fails in CI on three tests, always the same three, always after a test that creates an admin user. Nothing in those three tests mentions an admin. What is the most likely cause and what do you change?',
        solution: `# a session- or module-scoped fixture is leaking state: the admin user, or an
# auth dependency override that was never cleared, survives into later tests

# fixes: function-scope the fixture, clear overrides in a finally block,
# and make each test create the data it needs
@pytest.fixture
def client(session):
    app.dependency_overrides[get_session] = lambda: session
    try:
        with TestClient(app) as c:
            yield c
    finally:
        app.dependency_overrides.clear()`,
        note: 'Order-dependent failures are almost always shared state. The fix is isolation, not reordering the tests.',
      },
    ],
    interviewQuestions: [
      'How does `TestClient` test an API without a running server?',
      'What are three ways to isolate the database between tests, and which is fastest?',
      'How do you test an authenticated route without a real token?',
      'Why is asserting the whole response body a bad idea?',
      'What makes a test order-dependent, and how do you remove that dependency?',
    ],
    sources: [SRC.fastapiTesting, SRC.pytestFixtures, SRC.pytest],
  },
  {
    topicId: 'g1-gitlinux',
    objectives: [
      'Work with branches, rebases and pull requests without losing commits',
      'Explain what a rebase rewrites and when not to do it',
      'Use the shell to inspect files, processes and exit codes',
      'Read a process list and a log stream when a service misbehaves',
    ],
    sections: [
      {
        heading: 'The model: commits, branches and HEAD',
        paragraphs: [
          'A commit is an immutable snapshot with a parent pointer. A branch is a movable name pointing at a commit, and `HEAD` says which branch you are on. Nothing is "on" a branch in the way a file is in a folder; a branch is a label on a commit graph.',
          'That model explains most git behaviour: creating a branch is cheap because it is one pointer, and deleting a branch deletes a label, not the commits, until they are unreferenced.',
        ],
        bullets: [
          '`git switch -c feature/x` creates a branch and moves `HEAD` to it.',
          '`git log --oneline --graph --decorate` is the fastest way to see the shape of history.',
          'A detached `HEAD` means you are on a commit, not a branch: commit there and the work is easy to lose.',
        ],
      },
      {
        heading: 'Merge and rebase answer different questions',
        paragraphs: [
          'A merge keeps history as it happened and adds a commit with two parents. A rebase replays your commits onto a new base, which produces new commits with new hashes and a straight line.',
          'Rebase is for local cleanup before sharing: squash the "fix typo" commits, put your branch on top of the latest main. It is not for commits someone else already pulled, because their copies keep the old hashes and the histories diverge.',
        ],
      },
      {
        heading: 'Conflicts are a normal state, not a failure',
        paragraphs: [
          'A conflict happens when both sides changed the same lines. Git stops and marks the file; you edit it to the version you want, `git add` it, and continue with `git rebase --continue` or commit the merge.',
          '`git rebase --abort` returns to where you started, which is the right move when a conflict resolution is going wrong: nothing is lost, and you can retry with more context.',
        ],
        bullets: [
          '`git status` during a conflict names the files and the next command.',
          'Resolve by reading both sides, not by picking one wholesale.',
          'Never force-push a shared branch to "fix" history; it rewrites commits other people have.',
        ],
      },
      {
        heading: 'The shell is the debugging tool you already have',
        paragraphs: [
          'A pipeline connects one program\'s output to the next program\'s input, so small tools compose into exactly the query you need. `ps aux | grep uvicorn` answers "is my service running and with which arguments", and `grep -r "TODO" src/` answers "where is this handled".',
          'Exit codes are the contract between commands: `0` means success and anything else means failure, which is why `cmd && next` and `cmd || fallback` work. A script that ignores exit codes reports success after a failure.',
        ],
      },
      {
        heading: 'Reading a misbehaving service',
        paragraphs: [
          'Three questions, three tools. Is the process alive and with which arguments: `ps`. Is it writing errors: `tail -f` on its log. Did the last command actually succeed: check `echo $?` or the exit status.',
          'On a shared box, `ps` also shows who owns the process and how long it has run, which is often enough to spot a stale worker from an old deploy still holding a port.',
        ],
        bullets: [
          '`ps aux | grep -v grep | grep uvicorn` removes the grep process itself from the list.',
          '`tail -f file.log | grep ERROR` follows and filters at the same time.',
          '`kill <pid>` sends SIGTERM, which a well-written service handles by finishing in-flight work.',
        ],
      },
    ],
    examples: [
      {
        title: 'A clean branch before a pull request',
        code: `git switch -c feature/order-pagination
# ... commits ...
git fetch origin
git rebase origin/main          # replay your work on the latest main

# conflict:
#   edit the file, keep the intended result, then
git add src/orders/api.py
git rebase --continue

# going wrong? return to the starting point
git rebase --abort

git push -u origin feature/order-pagination
# a rebase after pushing needs --force-with-lease, and only on your own branch`,
        note: 'Rebase before the pull request keeps review simple; `--force-with-lease` refuses if someone else pushed to your branch in the meantime.',
      },
      {
        title: 'Finding out why a service is not responding',
        code: `ps aux | grep -v grep | grep uvicorn
# user  1234  0.4  1.2  ...  python -m uvicorn app.main:app --port 8000

ss -ltnp | grep 8000           # who holds the port
tail -f /var/log/app/error.log | grep -i error

echo $?                        # exit status of the last command
cmd && echo ok || echo failed  # branch on it explicitly`,
        note: 'Process, port, log, exit status: four checks that answer most "it is down" reports before you touch the code.',
      },
    ],
    useCases: [
      'A feature branch that drifted behind main for a week: rebase before review so the diff shows only the change.',
      'A stale worker from a previous deploy still holding port 8000: `ps` plus `ss` finds it in seconds.',
      'A deploy script that "succeeded" while the migration failed: the missing `set -e` or exit-code check is the bug.',
    ],
    mistakes: [
      {
        mistake: 'Force-pushing a shared branch after a rebase.',
        why: 'It replaces commits other people have based work on, so their next pull creates duplicate commits or loses changes.',
        fix: 'Rebase only your own unpushed work; on a shared branch, merge instead, and use `--force-with-lease` if you must rewrite your own.',
      },
      {
        mistake: 'Resolving a conflict by taking "ours" or "theirs" wholesale.',
        why: 'It silently drops one side\'s change, and the loss is invisible in review because the file looks resolved.',
        fix: 'Read both sides and write the intended result, then run the tests before continuing.',
      },
      {
        mistake: 'A shell script with no `set -e` and no exit-code checks.',
        why: 'A failed step is ignored and the next command runs on a broken state, so the script reports success after doing half the job.',
        fix: 'Use `set -euo pipefail`, and check the exit status where a failure is expected and handled.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Create a branch, make two commits, then squash them into one with an interactive rebase, and confirm with `git log --oneline` that the branch has one commit on top of main. Then push it and open a pull request.',
        solution: `git switch -c feature/small-fix
# commit, commit
git rebase -i origin/main
# in the editor: keep the first line as 'pick', change the second to 'squash'
# write the combined message, save
git log --oneline -3
git push -u origin feature/small-fix`,
        note: 'The squash is local history cleanup; nothing has been shared yet, which is exactly when it is safe.',
      },
      {
        kind: 'debugging',
        prompt: 'A service on a shared box stopped responding after a deploy. Write the four commands you would run, in order, and what each answer tells you.',
        solution: `ps aux | grep -v grep | grep uvicorn     # is it running, with which args, since when
ss -ltnp | grep 8000                     # is the port held, and by which pid
tail -n 100 /var/log/app/error.log       # what did it log just before it stopped
echo $?                                  # did the deploy command actually succeed

# a pid from an older deploy holding the port explains a "deploy succeeded but
# nothing changed" report; a traceback in the log explains a crash loop`,
        note: 'Each command eliminates a different cause, so the order narrows the problem instead of guessing.',
      },
    ],
    interviewQuestions: [
      'What does a rebase actually rewrite, and when must you not do it?',
      'How do you resolve a merge conflict without losing the other side\'s change?',
      'Why does `git status` during a conflict tell you the next command?',
      'What does an exit code of 0 mean in a shell pipeline, and why does `set -e` matter in a deploy script?',
      'How do you find which process is holding a port?',
    ],
    sources: [SRC.gitBook, SRC.gitRebase, SRC.manPs, SRC.manGrep],
  },
];
