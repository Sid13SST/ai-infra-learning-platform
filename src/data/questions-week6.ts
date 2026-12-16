import type { Question } from '../types';
import { SRC } from './curriculum';

const TCP = [SRC.rfc9293.url, SRC.rfc768.url];
const DNS = [SRC.rfc1035.url, SRC.rfc8446.url];
const PX = [SRC.rfc9110.url, SRC.rfc9112.url];
const WS = [SRC.rfc6455.url, SRC.mdnWs.url];

export const week6Questions: Question[] = [
  {
    id: 'q-c8-1', topicId: 'c8-tcp', kind: 'mcq', difficulty: 2,
    prompt: 'Two writes of 100 bytes each are sent on one TCP connection. What can the receiver see?',
    choices: [
      { id: 'a', text: 'Any split of the 200 bytes across reads, because TCP is a byte stream' },
      { id: 'b', text: 'Exactly two reads of 100 bytes' },
      { id: 'c', text: 'One read of 200 bytes, always' },
      { id: 'd', text: 'Two datagrams, in order, one per write' },
    ],
    correct: ['a'],
    explanation: 'TCP delivers a byte stream, not messages. Reads can split or merge writes, so message boundaries must be encoded by the application with a length prefix or a delimiter.',
    misconception: 'Treating a write as a message the peer will read as one unit.',
    hints: ['What does TCP guarantee about ordering versus boundaries?', 'What happens to a read that arrives mid-message?'],
    sources: TCP,
  },
  {
    id: 'q-c8-2', topicId: 'c8-tcp', kind: 'scenario', difficulty: 3,
    prompt: 'A service shows thousands of sockets in CLOSE_WAIT and then fails with "too many open files". Explain the state and give the fix.',
    modelAnswer: 'CLOSE_WAIT means the peer sent a FIN and the local process has not closed its side, so the connection is half-closed and waiting for the application. Each one holds a descriptor, so thousands of them exhaust the limit and every new connection fails. The fix is to close on end of stream: a read that returns zero bytes must lead to a close in a finally or context manager, and the same applies on error paths. Raising ulimit only delays the failure.',
    rubric: ['Explains CLOSE_WAIT as the peer closed and the app did not', 'Fixes the close on end-of-stream and error paths', 'Says why raising the limit is not the fix'],
    explanation: 'CLOSE_WAIT is an application bug by definition: the kernel is waiting for the process to close a socket it already knows is finished.',
    hints: ['Who is responsible for closing in CLOSE_WAIT?', 'What does recv returning zero bytes mean?'],
    sources: TCP,
  },
  {
    id: 'q-c9-1', topicId: 'c9-dns', kind: 'mcq', difficulty: 2,
    prompt: 'You change an A record and users still reach the old server an hour later. Why?',
    choices: [
      { id: 'a', text: 'Resolvers cached the old answer for its TTL, which was set before the change' },
      { id: 'b', text: 'The record is invalid and needs a CNAME' },
      { id: 'c', text: 'TLS is serving the old certificate' },
      { id: 'd', text: 'The load balancer needs a restart' },
    ],
    correct: ['a'],
    explanation: 'Every resolver between the client and the zone keeps its copy until the TTL expires. Lowering the TTL at the moment of the change does not affect copies already cached with the old value.',
    misconception: 'Believing a DNS edit is immediate everywhere.',
    hints: ['What does a cache honour, the new TTL or the one it stored?', 'When should the TTL be lowered?'],
    sources: DNS,
  },
  {
    id: 'q-c9-2', topicId: 'c9-dns', kind: 'scenario', difficulty: 3,
    prompt: 'Staging resolves to nothing while production works, and both are CNAMEs to internal names. Give the diagnosis path and the fix.',
    modelAnswer: 'Query the name through the resolver and then directly against the authoritative server: if the zone returns a CNAME whose target has no A record, the target is the problem, not the alias. A CNAME is a promise that the target resolves, so a missing target produces NXDOMAIN or an empty answer for the alias. Fix by giving the target an address, or by pointing the alias at a name that resolves, then verify with dig against the authority and confirm the resolver catches up after the TTL.',
    rubric: ['Checks the resolver and the authoritative server separately', 'Identifies the CNAME target as the failure point', 'Fixes the target and verifies through both views'],
    explanation: 'An alias is only as good as its target. The failure appears at the alias, but the cause is one hop further along the chain.',
    hints: ['Does the target name resolve?', 'Which view shows the CNAME and the failure together?'],
    sources: DNS,
  },
  {
    id: 'q-c10-1', topicId: 'c10-proxy', kind: 'mcq', difficulty: 2,
    prompt: 'What does a 504 from a reverse proxy mean?',
    choices: [
      { id: 'a', text: 'The proxy waited for the backend past its read timeout and gave up' },
      { id: 'b', text: 'The backend returned a malformed response' },
      { id: 'c', text: 'The client sent an invalid request' },
      { id: 'd', text: 'The backend refused the connection' },
    ],
    correct: ['a'],
    explanation: '504 is a timeout waiting for the response. A refused or malformed upstream response is a 502, and an invalid client request is a 4xx.',
    misconception: 'Treating 502 and 504 as the same gateway failure.',
    hints: ['Which one involves waiting?', 'What is a 502 then?'],
    sources: PX,
  },
  {
    id: 'q-c10-2', topicId: 'c10-proxy', kind: 'scenario', difficulty: 3,
    prompt: 'Twenty app instances each open a 50-connection pool to a database that allows 200 connections. What breaks, and how do you size it correctly?',
    modelAnswer: 'The pools together can demand 1,000 connections against a 200 limit, so most requests wait for a connection or the database refuses new ones, which shows up as latency and then as connection errors rather than as obvious pool exhaustion. Size from the backend budget: 200 connections divided by 20 instances leaves 10 per instance, with a little headroom reserved for migrations and admin sessions. Then check that the app timeout is shorter than the proxy timeout so a waiting request fails with a real status instead of a gateway error.',
    rubric: ['Multiplies the pool by the instance count', 'Sizes from the database limit with headroom', 'Keeps app timeouts shorter than proxy timeouts'],
    explanation: 'A pool is a per-instance budget, but the database limit is global. The multiplication is the outage.',
    hints: ['What is the total across instances?', 'Who owns the 200 limit?'],
    sources: PX,
  },
  {
    id: 'q-b7-1', topicId: 'b7-ws', kind: 'mcq', difficulty: 2,
    prompt: 'How does a WebSocket connection begin?',
    choices: [
      { id: 'a', text: 'An HTTP request with Upgrade: websocket that the server answers with 101' },
      { id: 'b', text: 'A UDP handshake on port 443' },
      { id: 'c', text: 'A raw TCP connection with a custom binary preamble' },
      { id: 'd', text: 'A TLS handshake on a separate port' },
    ],
    correct: ['a'],
    explanation: 'The client sends `Upgrade: websocket` and `Connection: Upgrade` with a key; a server that agrees answers 101 Switching Protocols and the same connection carries frames from then on.',
    misconception: 'Thinking WebSockets bypass HTTP entirely from the start.',
    hints: ['What does the 101 response mean?', 'Where would you put the auth credential?'],
    sources: WS,
  },
  {
    id: 'q-b7-2', topicId: 'b7-ws', kind: 'scenario', difficulty: 3,
    prompt: 'A live dashboard stops updating after about a minute but still shows "connected", and the server logs nothing. Diagnose it and give the two fixes.',
    modelAnswer: 'A proxy in the path is closing idle connections after roughly a minute and neither end is told, so the socket is gone while the client still believes it is connected. Fix one: a heartbeat, with the server pinging every 20 to 25 seconds and closing when a pong does not arrive, which keeps the connection active and detects a dead peer. Fix two: a client-side watchdog that closes and reconnects when nothing arrives within a window, and shows a reconnecting state instead of "connected". Verify by leaving the dashboard idle past the proxy timeout and confirming the heartbeat keeps it alive.',
    rubric: ['Names an idle timeout in the path', 'Adds a heartbeat with a pong check', 'Adds client reconnect and a reconnecting state'],
    explanation: 'Nothing in the protocol or in TCP tells the application that an intermediary dropped an idle connection. A heartbeat is the only signal.',
    hints: ['What closes an idle connection silently?', 'What does the client do when a pong never arrives?'],
    sources: WS,
  },
];
