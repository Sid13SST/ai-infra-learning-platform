import type { Lesson } from '../types';
import { SRC } from './curriculum';

export const week6Lessons: Lesson[] = [
  {
    topicId: 'c8-tcp',
    objectives: [
      'State exactly what TCP guarantees and what it leaves to the application',
      'Walk a connection through its lifecycle, including TIME_WAIT and RST',
      'Explain when UDP is the right transport and what you must add yourself',
      'Diagnose head-of-line blocking and connection exhaustion from symptoms',
    ],
    sections: [
      {
        heading: 'TCP gives you a reliable, ordered byte stream',
        paragraphs: [
          'TCP delivers bytes in order, without gaps or duplicates, or it reports a failure. Sequence numbers let the receiver detect missing data, and the sender retransmits after a timeout or fast retransmit when duplicate acknowledgements arrive (RFC 9293).',
          'It is a stream, not messages. Two writes can arrive as one read, and one write can arrive in three reads, so any message boundary has to be encoded by the application: a length prefix, a delimiter, or a framing layer like HTTP.',
        ],
        bullets: [
          'Reliability and ordering are per connection, not per request.',
          'Flow control protects the receiver; congestion control protects the network.',
          'There is no message boundary in the stream: framing is your job.',
        ],
      },
      {
        heading: 'The lifecycle, and the states that surprise people',
        paragraphs: [
          'A connection is established with the three-way handshake: SYN, SYN-ACK, ACK. It ends with FIN from one side, FIN from the other, and an acknowledgement, so each direction closes independently.',
          'The side that closes first waits in TIME_WAIT for twice the maximum segment lifetime, so a delayed duplicate cannot be mistaken for a new connection. A busy client making many short connections can exhaust local ports in TIME_WAIT, which is what connection reuse and keep-alive exist to prevent.',
        ],
        bullets: [
          '`RST` is an abrupt close: the peer is telling you the connection is not valid, not that it finished.',
          'CLOSE_WAIT piling up means your process received a FIN and never closed its side.',
          'A listen backlog that is full drops new SYNs, which clients see as a connect timeout.',
        ],
      },
      {
        heading: 'UDP: the minimum mechanism, on purpose',
        paragraphs: [
          'UDP sends datagrams with almost no protocol machinery. RFC 768 is explicit that delivery and duplicate protection are not guaranteed, so ordering, retransmission and congestion behaviour become the application\'s problem.',
          'That is a feature for latency-sensitive or loss-tolerant traffic: DNS queries, voice and video, metrics, and anything where a late packet is worthless. It is the wrong choice when you need every byte, in order, exactly once.',
        ],
      },
      {
        heading: 'Head-of-line blocking',
        paragraphs: [
          'Because TCP delivers in order, one lost segment stalls everything behind it on that connection, even if later data has arrived. With one connection per request that only affects one request; with many logical streams multiplexed on one connection, a single loss stalls them all.',
          'This is why HTTP/3 moved to QUIC over UDP: independent streams that do not wait for each other\'s retransmissions. On TCP, the practical mitigations are more connections, smaller responses, and not multiplexing latency-critical traffic behind bulk transfers.',
        ],
      },
      {
        heading: 'What to look at when a connection misbehaves',
        paragraphs: [
          'Connection states tell the story before any log does. Many SYN-SENT means the handshake is not completing: a firewall, a wrong port, or a full backlog. Many CLOSE_WAIT means the application is not closing. Many TIME_WAIT means short-lived connections that should be pooled.',
          'Retransmission counters rising while throughput falls is packet loss; throughput falling with no loss is usually congestion control or a receiver window that is too small.',
        ],
      },
    ],
    examples: [
      {
        title: 'Framing a stream yourself',
        code: `import json, struct

def send_message(sock, payload: dict):
    body = json.dumps(payload).encode()
    sock.sendall(struct.pack("!I", len(body)) + body)   # 4-byte length prefix

def recv_exact(sock, n):
    buf = b""
    while len(buf) < n:
        chunk = sock.recv(n - len(buf))
        if not chunk:
            raise ConnectionError("peer closed mid-message")
        buf += chunk
    return buf

def recv_message(sock):
    (length,) = struct.unpack("!I", recv_exact(sock, 4))
    return json.loads(recv_exact(sock, length))`,
        note: 'The length prefix is what turns a byte stream into messages. Without it a read boundary is not a message boundary.',
      },
      {
        title: 'Connection reuse versus one connection per call',
        code: `# 500 calls, one connection each: 500 handshakes, 500 TIME_WAIT entries
for url in urls:
    requests.get(url, timeout=5)

# pooled session: one handshake per host, reused across calls
with requests.Session() as session:
    adapter = requests.adapters.HTTPAdapter(pool_connections=20, pool_maxsize=50)
    session.mount("https://", adapter)
    for url in urls:
        session.get(url, timeout=5)`,
        note: 'Pooling is the fix for both TIME_WAIT exhaustion and the latency of a handshake per call.',
      },
    ],
    useCases: [
      'A client that opens a connection per request and runs out of local ports: pool the connections.',
      'Voice or video where a late packet is useless: UDP, with the application deciding what to do about loss.',
      'A service where one large response stalls everything: separate connections or a multiplexed transport, not a bigger buffer.',
    ],
    mistakes: [
      {
        mistake: 'Treating a TCP read as one message.',
        why: 'TCP is a byte stream: one read can return half a message or two of them, so a parser that assumes boundaries fails intermittently under load.',
        fix: 'Frame the stream with a length prefix or a delimiter and read until the message is complete.',
      },
      {
        mistake: 'Assuming a closed connection means the request failed.',
        why: 'A peer can close after processing, and a retry then duplicates the work if the method is not idempotent.',
        fix: 'Make the operation idempotent, or check state before retrying.',
      },
      {
        mistake: 'Ignoring CLOSE_WAIT sockets piling up.',
        why: 'The peer closed and your process did not, so descriptors leak until the limit is hit and every new connection fails.',
        fix: 'Close the socket on end of stream, in a `finally` or context manager, and alert on CLOSE_WAIT count.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write a client that opens 2,000 short TCP connections to a local server, first without reuse and then through a pooled connection. Compare the time taken and the number of sockets left in TIME_WAIT after each run.',
        solution: `# run 1: one connection per request
for _ in range(2000):
    with socket.create_connection(("127.0.0.1", 8001), timeout=2) as s:
        s.sendall(b"ping"); s.recv(4)

# run 2: one connection, many requests
with socket.create_connection(("127.0.0.1", 8001), timeout=2) as s:
    for _ in range(2000):
        s.sendall(b"ping"); s.recv(4)

# inspect afterwards
ss -tan state time-wait | wc -l`,
        note: 'The second run is faster and leaves almost nothing in TIME_WAIT, which is the whole reason pooling exists.',
      },
      {
        kind: 'debugging',
        prompt: 'A client reports connect timeouts to one service while the service reports low CPU. `ss -tan` on the server shows a large number of SYN-RECV and the listen backlog at its limit. What are the two likely causes and the fix for each?',
        solution: `# cause 1: the accept loop cannot keep up - the application is slow to accept
#   fix: accept faster (separate accept thread/loop), or raise the backlog and
#        remove blocking work between accepts

# cause 2: a firewall or proxy is dropping the final ACK, so connections never
#   complete and sit in SYN-RECV
#   fix: check the path and the proxy's idle/connect timeouts

# verify with: ss -ltn (Send-Q is the backlog), and netstat -s for listen overflows`,
        note: 'SYN-RECV at scale is either an accept bottleneck or a path dropping packets. The listen overflow counter tells you which.',
      },
    ],
    interviewQuestions: [
      'What does TCP guarantee, and what does it not guarantee?',
      'Why does a closing side wait in TIME_WAIT?',
      'When is UDP the right choice, and what must you build yourself?',
      'What is head-of-line blocking, and why did HTTP/3 move to QUIC?',
      'What does a growing CLOSE_WAIT count tell you about your service?',
    ],
    sources: [SRC.rfc9293, SRC.rfc768],
  },
  {
    topicId: 'c9-dns',
    objectives: [
      'Trace a name from stub resolver to authoritative server',
      'Read the record types that decide where traffic goes',
      'Explain why a DNS change is not instant, and what TTL has to do with it',
      'Say what TLS proves about a server and what it does not',
    ],
    sections: [
      {
        heading: 'Resolution is a delegation walk',
        paragraphs: [
          'A stub resolver on your machine asks a recursive resolver. That resolver walks the hierarchy: root servers point at the top-level domain, the TLD points at the zone\'s name servers, and the authoritative server for the zone returns the answer (RFC 1035).',
          'The recursive resolver caches each answer for the record\'s TTL, which is why a change at the authoritative server is not visible everywhere at once. Every cache between you and the zone keeps serving the old answer until its copy expires.',
        ],
        bullets: [
          'Authoritative answer: from the zone itself, with the TTL.',
          'Cached answer: from a resolver, with the remaining TTL counting down.',
          'A negative answer is cached too, so a record you add can stay "not found" for the negative TTL.',
        ],
      },
      {
        heading: 'The records that decide routing',
        paragraphs: [
          '`A` and `AAAA` map a name to an IPv4 and IPv6 address. `CNAME` aliases one name to another and cannot coexist with other records at the same name. `MX` points mail at a host, `TXT` carries verification and policy strings, `NS` delegates a zone, and `SOA` carries the zone\'s authority and timing values.',
          'For a backend service the practical set is A/AAAA for the entry point and CNAME for environment aliases. A CNAME chain adds a lookup per hop, and a chain pointing at a name that does not resolve is a common cause of "it works locally, not in staging".',
        ],
      },
      {
        heading: 'Why DNS changes feel broken',
        paragraphs: [
          'A change propagates at the speed of the slowest cache. A record with a one-hour TTL can be wrong for an hour after the edit, and lowering the TTL immediately does not help: caches already hold the old TTL. The practice is to lower the TTL well before a planned move, then change the record, then raise it again.',
          'Stale answers also come from local caches: the OS resolver cache, a browser cache, a corporate proxy. Checking with an authoritative server directly separates "the zone is right" from "your resolver is stale".',
        ],
      },
      {
        heading: 'What TLS proves, and what it does not',
        paragraphs: [
          'TLS gives you three things: confidentiality on the wire, integrity of what arrives, and authentication of the server through a certificate chain that the client can verify against a trusted root (RFC 8446 for TLS 1.3).',
          'It does not prove that the application behind the certificate is correct, or that the service is the one you meant to reach beyond the name you asked for. Certificate expiry is an availability incident with a fixed timer, so it belongs in monitoring, not in a calendar reminder someone might miss.',
        ],
        bullets: [
          'The certificate is bound to the name, not to the IP address, which is why SNI exists.',
          'A redirect from HTTP to HTTPS protects nothing on the first request; HSTS is what removes that first plaintext hop.',
          'TLS terminates somewhere: at the proxy, at the load balancer, or in the app. Knowing where decides what the app can see.',
        ],
      },
      {
        heading: 'Debugging a name',
        paragraphs: [
          'Ask the resolver, then ask the authority. `dig name` shows what your resolver returns; `dig @<authoritative-ns> name` shows what the zone actually holds. If they disagree, it is caching, not a broken record.',
          'Check the whole path when the name is fine but the service is not: the record may point at an old IP, a load balancer may have no healthy targets, or the certificate may not cover the name being requested.',
        ],
      },
    ],
    examples: [
      {
        title: 'Separating the zone from the cache',
        code: `# what my resolver says (may be cached)
dig +short api.example.com

# what the zone actually holds
dig +short api.example.com @ns1.example.com

# the full answer, including TTL and the chain
dig api.example.com

# what the certificate covers and when it expires
echo | openssl s_client -connect api.example.com:443 -servername api.example.com 2>/dev/null \
  | openssl x509 -noout -subject -dates`,
        note: 'If the resolver and the authority disagree, nothing is broken in the zone: something is cached.',
      },
      {
        title: 'A CNAME chain that breaks staging',
        code: `# staging.example.com CNAME api.staging.internal
# api.staging.internal has no A record -> NXDOMAIN

dig +short staging.example.com          # empty
dig staging.example.com                 # shows the CNAME, then the failure
dig +short api.staging.internal         # empty: the target does not resolve

# fix: give the target an address, or point the CNAME at a name that resolves`,
        note: 'A CNAME is a promise that the target resolves. When the target is missing, the client sees "no such host" and the real cause is one hop away.',
      },
    ],
    useCases: [
      'A migration where traffic still reaches the old server for an hour: TTL was never lowered before the change.',
      'A staging environment that resolves nowhere: a CNAME whose target has no A record.',
      'An outage at midnight caused by an expired certificate: expiry belongs in monitoring with an alert at 14 days.',
    ],
    mistakes: [
      {
        mistake: 'Lowering the TTL at the moment you change the record.',
        why: 'Resolvers already cached the old, longer TTL, so the change still takes the old time to propagate.',
        fix: 'Lower the TTL a day or more before the change, make the change, then raise it back.',
      },
      {
        mistake: 'Putting a CNAME at the zone apex.',
        why: 'The apex must carry SOA and NS records, and a CNAME cannot coexist with other records at the same name.',
        fix: 'Use A/AAAA or an ALIAS/ANAME feature of the DNS provider for apex pointing.',
      },
      {
        mistake: 'Assuming HTTPS means the right service answered.',
        why: 'TLS authenticates the name you asked for; a wrong name, a stale record or a proxy can still lead to a service you did not intend.',
        fix: 'Verify the name, the certificate subject and the deployment identity separately.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'For a name you control, write down the TTL, query it through your resolver and directly against the authoritative name server, then change a TXT record and time how long each view takes to agree. Record the numbers.',
        solution: `dig +short TXT _check.example.com
dig +short TXT _check.example.com @ns1.example.com
# edit the TXT record at the provider
# poll both views once a minute until they match; the resolver view lags by
# up to the TTL that was cached before the edit`,
        note: 'The exercise is the measurement: the lag is the TTL, and it is the number to plan a migration around.',
      },
      {
        kind: 'debugging',
        prompt: 'Users in one region cannot reach the API; users elsewhere can. DNS returns two A records. The certificate is valid. Name the three checks that separate DNS, routing and the service.',
        solution: `# 1. DNS: does the region's resolver return both records, or one stale one?
dig +short api.example.com @8.8.8.8

# 2. routing: can the region reach each address at all?
curl -sv --max-time 5 https://api.example.com/health --resolve api.example.com:443:<ip>

# 3. service: is the target behind that address healthy in the load balancer?
#    (a healthy DNS answer pointing at an unhealthy target is a service problem)`,
        note: 'Three layers, three checks. A healthy DNS answer is not the same as a healthy target.',
      },
    ],
    interviewQuestions: [
      'Walk through how a name becomes an IP address.',
      'Why is a DNS change not instant, and how do you plan for that?',
      'What does a CNAME do, and where can it not be used?',
      'What does TLS authenticate, and what does it leave unproven?',
      'How do you tell a stale cache from a broken zone?',
    ],
    sources: [SRC.rfc1035, SRC.rfc8446],
  },
  {
    topicId: 'c10-proxy',
    objectives: [
      'Distinguish a forward proxy from a reverse proxy by who it serves',
      'Say what a reverse proxy adds and what it hides',
      'Size an upstream connection pool and explain why it is not "as big as possible"',
      'Tell a 502 from a 504 from a client timeout by what each one means',
    ],
    sections: [
      {
        heading: 'Two directions, one idea',
        paragraphs: [
          'A forward proxy sits in front of clients and makes requests on their behalf: it hides the client, enforces egress policy, and caches. A reverse proxy sits in front of servers and accepts requests on their behalf: it hides the backend, terminates TLS, routes by path or host, and buffers.',
          'Both are intermediaries in the sense RFC 9110 defines: a party between client and origin that forwards a message. Everything below is about the reverse direction, because that is the one a backend engineer owns.',
        ],
      },
      {
        heading: 'What a reverse proxy does for you',
        paragraphs: [
          'It terminates TLS so the app speaks plain HTTP on a private network. It routes by host or path to different services. It buffers slow clients so the app is not held open by a slow reader. It can add request ids, strip internal headers, compress, and serve static files without touching the app.',
          'It also hides things, which is the cost: the app sees the proxy\'s address as the client unless the forwarding headers are trusted, and the real request timeout is the smallest of three timeouts (client, proxy, app). Debugging without knowing those numbers is guesswork.',
        ],
        bullets: [
          'Client address comes from `X-Forwarded-For` or `Forwarded`, and only if the proxy sets it.',
          'The effective timeout is the minimum of every hop\'s timeout.',
          'Body size limits are usually enforced at the proxy, before your validation runs.',
        ],
      },
      {
        heading: 'Load balancing is health checking plus a choice',
        paragraphs: [
          'Round robin spreads evenly and ignores load. Least connections follows capacity better. Hashing on a key keeps related requests on one backend, which is required for anything stateful. Whatever the algorithm, a health check that only tests "process is up" will happily route traffic to an instance that cannot reach the database.',
          'A good health check tests what the request needs: the database connection, the cache, and the config the service cannot run without. A shallow check keeps bad instances in rotation, and a deep check can take the whole fleet out at once, so most teams run a shallow liveness check and a deeper readiness check with a separate route.',
        ],
      },
      {
        heading: 'Connection pooling upstream',
        paragraphs: [
          'A pool keeps a set of open connections to the backend and lends them out per request, which removes the handshake from every call. The size is a budget, not a maximum: 200 app workers each opening 50 connections is 10,000 connections at the database, which is usually far past what it can serve.',
          'Keep-alive also needs a lifetime shorter than the backend\'s idle timeout. A pooled connection that the backend already closed is a request that fails on a connection the client thought was healthy, which is what retries on idempotent requests are for.',
        ],
        bullets: [
          'Size the pool from the backend limit divided by the number of app instances.',
          'Set a max lifetime below the upstream idle timeout.',
          'A single connection is serialised: concurrency needs more than one, even with keep-alive.',
        ],
      },
      {
        heading: 'Timeouts, and what each gateway error means',
        paragraphs: [
          '`502 Bad Gateway` means the proxy reached something and got an invalid or refused response: the backend crashed, closed the connection mid-response, or returned something unparseable. `504 Gateway Timeout` means the proxy gave up waiting for a response that never came.',
          'That distinction points at different bugs. A 502 spike after a deploy is usually the app crashing or a bad upstream address; a 504 spike is usually a slow query or a saturated pool. A client-side timeout with no gateway error at all means the request never reached the proxy.',
        ],
      },
    ],
    examples: [
      {
        title: 'A reverse proxy config that states its timeouts',
        code: `upstream api {
    server 10.0.0.11:8000 max_fails=3 fail_timeout=10s;
    server 10.0.0.12:8000 max_fails=3 fail_timeout=10s;
    keepalive 32;                      # pooled connections to the app
}

server {
    listen 443 ssl;
    server_name api.example.com;

    location / {
        proxy_pass http://api;
        proxy_http_version 1.1;        # required for upstream keepalive
        proxy_set_header Connection "";
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;

        proxy_connect_timeout 2s;      # reaching the app
        proxy_send_timeout    10s;     # writing the request
        proxy_read_timeout    30s;     # waiting for the response
    }
}`,
        note: 'Three timeouts for three phases. A 504 after 30 seconds points at read timeout, not at connect.',
      },
      {
        title: 'Reading the failure from the code',
        code: `# backend refused or crashed mid-response
$ curl -s -o /dev/null -w '%{http_code}\n' https://api.example.com/orders
502

# backend alive but slower than the proxy's read timeout
504

# proxy fine, backend returned a domain error
409

# nothing answered at all: client timeout, DNS, or a firewall
curl: (28) Operation timed out after 5001 milliseconds`,
        note: 'Four different failures, four different owners: the app, the query, the domain rule, and the network path.',
      },
    ],
    useCases: [
      'A service behind a proxy that sees every client as the proxy\'s IP: trust `X-Forwarded-For` only from the proxy, never from the internet.',
      'A pool sized at 100 per instance with 20 instances against a database that allows 200 connections: the pool is the outage.',
      'A 502 spike right after a deploy: the app is failing to start or crashing on boot, not a proxy bug.',
    ],
    mistakes: [
      {
        mistake: 'Sizing the upstream pool as large as the client pool.',
        why: 'Every instance multiplies the connections the backend must hold, so a big pool per instance becomes a connection storm at the database.',
        fix: 'Budget from the backend limit: total connections divided by the number of instances, with headroom.',
      },
      {
        mistake: 'Trusting `X-Forwarded-For` from any client.',
        why: 'The header is client-controlled unless a trusted proxy sets it, so rate limits and audit logs can be spoofed.',
        fix: 'Strip the header at the edge and set it there; read only the hop your own proxy added.',
      },
      {
        mistake: 'Setting one timeout and calling it done.',
        why: 'Connect, send and read fail for different reasons; one value either times out healthy slow requests or hides a stalled backend.',
        fix: 'Set each phase separately and make the app\'s own timeout the shortest, so the app returns a real error before the proxy gives up.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Run a small app behind a reverse proxy. Set the proxy read timeout to 5 seconds and add an endpoint that sleeps for 8. Record what the client sees. Then make the app time out at 3 seconds and return 503, and record what changes.',
        solution: `# proxy read timeout 5s, app sleeps 8s
curl -s -o /dev/null -w '%{http_code} %{time_total}\n' localhost/orders
# 504 5.0xx  -> the proxy gave up first

# app timeout 3s returning 503
# 503 3.0xx  -> the app answered first, and the body explains why
# lesson: the shortest timeout in the chain decides what the client sees`,
        note: 'The app should always time out before the proxy, so the client gets a real status instead of a gateway error.',
      },
      {
        kind: 'debugging',
        prompt: 'After a deploy, 20% of requests return 502 while the app logs look normal. The proxy log shows "upstream prematurely closed connection". Give three checks in order.',
        solution: `# 1. app: does the process stay up under load? check restarts and OOM kills
kubectl describe pod <pod> | grep -i "restart\|oom"   # or journalctl -u app

# 2. app: does any handler return before the response is written, or write
#    a body with a mismatched content-length?
grep -rn "Content-Length" app/ | head

# 3. proxy: is an idle keepalive connection being reused after the backend
#    closed it? set proxy_http_version 1.1 + keepalive and a max lifetime below
#    the app's idle timeout`,
        note: '"Prematurely closed" is the backend closing mid-response. Restarts and keepalive races are the two usual causes.',
      },
    ],
    interviewQuestions: [
      'What is the difference between a forward and a reverse proxy?',
      'What does a reverse proxy take away from the application?',
      'How do you size an upstream connection pool?',
      'What is the difference between 502 and 504, and what does each point at?',
      'Why must the app timeout be shorter than the proxy timeout?',
    ],
    sources: [SRC.rfc9110, SRC.rfc9112],
  },
  {
    topicId: 'b7-ws',
    objectives: [
      'Explain the HTTP Upgrade handshake that starts a WebSocket',
      'Name the frames that keep a connection alive and close it cleanly',
      'Explain why WebSockets are harder to scale than HTTP requests',
      'Choose between WebSockets and server-sent events for a given feature',
    ],
    sections: [
      {
        heading: 'A WebSocket starts life as an HTTP request',
        paragraphs: [
          'The client sends a normal HTTP request with `Upgrade: websocket` and `Connection: Upgrade`, plus a `Sec-WebSocket-Key`. A server that agrees answers `101 Switching Protocols`, and from then on the same TCP connection carries WebSocket frames instead of HTTP messages (RFC 6455).',
          'That handshake is why WebSockets pass through proxies and firewalls that already allow HTTP, and why authentication is usually done in the upgrade request: a cookie or a token header on the handshake is the only point where HTTP semantics apply.',
        ],
        bullets: [
          'The path is an ordinary HTTP path, so routing rules and auth middleware still apply at upgrade time.',
          'A proxy must allow the upgrade, and many time out idle connections after 60 seconds.',
          'Once upgraded, there are no status codes, no headers and no caching.',
        ],
      },
      {
        heading: 'Frames, pings and close codes',
        paragraphs: [
          'After the upgrade, data travels in frames with an opcode: text, binary, continuation, and the control frames ping, pong and close. A ping must be answered with a pong, which is how both ends detect a dead peer that TCP has not noticed yet.',
          'A close frame carries a status code and an optional reason. A clean close is code 1000; an abnormal closure is 1006, which the application never receives as a frame because it means the connection dropped without one.',
        ],
      },
      {
        heading: 'Stateful connections change the scaling problem',
        paragraphs: [
          'An HTTP request is independent: any instance can serve it. A WebSocket is a long-lived connection pinned to one process, so routing is no longer free. A load balancer has to keep a client on the instance that holds its socket, or the design has to make any instance able to serve any message.',
          'The usual answer is a fan-out layer: instances subscribe to a pub/sub channel and deliver to their own local sockets, so a message published anywhere reaches every subscriber. Without that, a message sent to one instance never reaches clients connected to another.',
        ],
        bullets: [
          'Memory and file descriptors grow with connected clients, not with request rate.',
          'Deploys drop connections: clients must reconnect with backoff.',
          'Sticky routing is a workaround; a shared channel is the design.',
        ],
      },
      {
        heading: 'Server-sent events when the traffic is one way',
        paragraphs: [
          'Server-sent events keep a plain HTTP response open and stream `text/event-stream` messages from server to client. The browser reconnects automatically and can resume from the last event id, and there is no custom protocol to implement.',
          'If the client only needs updates, SSE is the smaller tool: it survives proxies that mishandle upgrades, needs no ping/pong, and reconnects on its own. WebSockets are for two-way traffic, or for binary frames, or for latency low enough that an HTTP response per message is too much.',
        ],
      },
      {
        heading: 'What actually breaks in production',
        paragraphs: [
          'Idle timeouts at a proxy close sockets that both ends still believe are open, so a heartbeat is required and both sides must handle a reconnect. A slow consumer with no backpressure makes the server buffer without limit, which is a memory leak shaped like a feature.',
          'Nothing reconnects for you: the client must implement reconnect with exponential backoff and a resume position, or users silently stop receiving updates while the UI still looks connected.',
        ],
      },
    ],
    examples: [
      {
        title: 'The upgrade request and response',
        code: `GET /v1/stream HTTP/1.1
Host: api.example.com
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==
Sec-WebSocket-Version: 13
Authorization: Bearer eyJhbGciOi...

HTTP/1.1 101 Switching Protocols
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=`,
        note: 'Everything before the 101 is ordinary HTTP: that is where the credential and the routing decision live.',
      },
      {
        title: 'Heartbeat and reconnect are both required',
        code: `# server: ping every 25s, drop a socket that misses two pongs
async def keepalive(ws):
    while True:
        await asyncio.sleep(25)
        try:
            pong = await ws.ping()
            await asyncio.wait_for(pong, timeout=10)
        except asyncio.TimeoutError:
            await ws.close(code=1001)   # going away
            return

# client: reconnect with backoff and resume from the last event id
let delay = 500;
function connect() {
  const ws = new WebSocket(url);
  ws.onclose = () => {
    setTimeout(connect, delay);
    delay = Math.min(delay * 2, 30000);
  };
  ws.onopen = () => { delay = 500; };
}`,
        note: 'The ping detects a dead peer; the backoff stops a reconnect storm. A socket that never reconnects looks connected in the UI forever.',
      },
    ],
    useCases: [
      'A trading or chat UI that needs two-way traffic: WebSocket with heartbeats and a pub/sub fan-out layer.',
      'A dashboard that only receives updates: server-sent events, which reconnect and resume by themselves.',
      'A deploy that drops every socket: clients reconnect with backoff, and the UI shows a reconnecting state instead of pretending to be live.',
    ],
    mistakes: [
      {
        mistake: 'Assuming a WebSocket is stateless like an HTTP request.',
        why: 'The connection is pinned to one process, so a second instance cannot serve it and a deploy ends it. Horizontal scaling needs sticky routing or a shared channel.',
        fix: 'Add a pub/sub fan-out so any instance can publish to every subscriber, and treat reconnects as normal operation.',
      },
      {
        mistake: 'No heartbeat, so dead connections stay open.',
        why: 'A proxy or NAT can drop an idle connection without telling either end, leaving a socket that looks open and delivers nothing.',
        fix: 'Ping on an interval shorter than the shortest idle timeout in the path, and close the socket when a pong does not arrive.',
      },
      {
        mistake: 'Using a WebSocket for one-way updates.',
        why: 'It adds a custom protocol, heartbeats, reconnect logic and proxy compatibility problems for traffic that a streaming HTTP response already carries.',
        fix: 'Use server-sent events for server-to-client streams and keep HTTP request/response for client actions.',
      },
    ],
    exercises: [
      {
        kind: 'coding',
        prompt: 'Write a client that connects, logs the close code when the connection ends, reconnects with exponential backoff, and stops after five attempts. Then kill the server mid-stream and confirm the sequence.',
        solution: `let attempts = 0;
function connect() {
  const ws = new WebSocket("wss://example.com/stream");
  ws.onopen = () => { attempts = 0; };
  ws.onclose = (e) => {
    console.log("closed", e.code);            // 1006 = dropped without a close frame
    if (attempts++ >= 5) return;
    setTimeout(connect, Math.min(500 * 2 ** attempts, 30000));
  };
}
connect();`,
        note: 'Code 1006 is the one you will see most: no close frame, which is exactly the case reconnect logic exists for.',
      },
      {
        kind: 'debugging',
        prompt: 'Users report that a live dashboard stops updating after about a minute but still shows "connected". The server logs no errors and connections stay open in the metrics. What is the most likely cause and the two fixes?',
        solution: `# a proxy in the path closes idle connections after ~60s; neither end noticed,
# so the socket is gone but the UI never got a close event

# fix 1: heartbeat - server pings every 20-25s and closes on a missing pong,
#        client sends its own ping or relies on the server's
# fix 2: client-side watchdog - if no message or pong within N seconds, close
#        and reconnect, and show a reconnecting state instead of "connected"`,
        note: 'An idle timeout is invisible to the application unless something periodically proves the connection is alive.',
      },
    ],
    interviewQuestions: [
      'How does a WebSocket connection start, and what does the 101 response mean?',
      'Why does a WebSocket need a heartbeat when TCP has keepalive?',
      'What changes about load balancing when connections are long-lived?',
      'When would you choose server-sent events over a WebSocket?',
      'What does close code 1006 tell you, and why is it never sent as a frame?',
    ],
    sources: [SRC.rfc6455, SRC.mdnWs, SRC.mdnSse],
  },
];
