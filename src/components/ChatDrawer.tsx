import { useRef, useState } from 'react';
import { useApp } from '../store/state';
import { retrieveScored, nearestTopics, type Chunk } from '../ai/retrieval';
import { buildAssistantSystemPrompt, providers, type ChatMessage } from '../ai/providers';

interface Entry {
  role: 'user' | 'assistant' | 'note';
  text: string;
  passages?: Chunk[];
}

function PassageList({ passages }: { passages: Chunk[] }) {
  return (
    <div className="stack" style={{ marginTop: 8 }}>
      {passages.map((chunk) => (
        <div className="passage" key={chunk.id}>
          <div className="row-between" style={{ marginBottom: 4 }}>
            <a href={`#/topic/${chunk.topicId}`} className="small">{chunk.topicTitle}</a>
            <span className="tiny dim">{chunk.kind}</span>
          </div>
          <div className="passage-text">{chunk.text.slice(0, 320)}{chunk.text.length > 320 ? '...' : ''}</div>
          {chunk.sources.length > 0 && (
            <div className="tiny dim" style={{ marginTop: 6 }}>
              {chunk.sources.slice(0, 2).map((source) => (
                <div key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// The answer arrives as plain prose; a model that still slips in markdown
// emphasis should not show the asterisks to him.
function plainAnswer(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '');
}

export function ChatDrawer() {
  const { state } = useApp();
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const historyRef = useRef<ChatMessage[]>([]);

  const provider = providers[state.settings.provider];
  const hasKey = state.settings.apiKey.trim().length > 0;
  // free mode runs through the proxy and needs no key of his own
  const freeMode = provider.id === 'openrouter';
  const canAsk = freeMode || hasKey;

  const ask = async () => {
    const question = input.trim();
    if (!question || busy) return;
    setInput('');
    setEntries((prev) => [...prev, { role: 'user', text: question }]);
    // platform notes are a hint, never a gate: weak matches are dropped, and a
    // question the curriculum knows nothing about is still answered normally
    const chunks = retrieveScored(question, 6)
      .filter((hit) => hit.score >= 8)
      .map((hit) => hit.chunk);

    if (!canAsk) {
      const nearest = nearestTopics(question, 3);
      setEntries((prev) => [
        ...prev,
        {
          role: 'note',
          text: chunks.length
            ? 'No model is available right now, so this is local search over the platform content instead of a written answer. The passages below are the closest matches, with their sources.'
            : `No model is available right now, and the platform content has nothing close. Nearest topics: ${nearest.map((n) => n.topicTitle).join(', ') || 'none found'}.`,
          passages: chunks.slice(0, 4),
        },
      ]);
      return;
    }

    setBusy(true);
    const system = buildAssistantSystemPrompt(chunks.map((c) => ({ topicTitle: c.topicTitle, kind: c.kind, text: c.text, sources: c.sources })));
    const messages: ChatMessage[] = [...historyRef.current, { role: 'user', content: question }];
    try {
      let answer: string;
      try {
        answer = await provider.send({ apiKey: state.settings.apiKey, model: state.settings.model, system, messages });
      } catch (error) {
        // free mode first; if the proxy is down or the free quota is spent,
        // a key he added himself still answers
        if (!freeMode || !hasKey) throw error;
        answer = await providers.sarvam.send({ apiKey: state.settings.apiKey, model: providers.sarvam.defaultModel, system, messages });
      }
      historyRef.current = [...messages, { role: 'assistant', content: answer }];
      setEntries((prev) => [...prev, { role: 'assistant', text: answer, passages: chunks.slice(0, 3) }]);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setEntries((prev) => [
        ...prev,
        {
          role: 'note',
          text: `The model call failed (${message}). Falling back to local search over the platform content for now. Free models allow 20 requests a minute and 50 a day, so this can also mean the daily free quota is spent.`,
          passages: chunks.slice(0, 4),
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button className="drawer-toggle" onClick={() => setOpen(true)}>
        <span className="dt-full">Ask the platform</span>
        <span className="dt-short">Ask</span>
      </button>
    );
  }

  return (
    <div className="drawer" role="dialog" aria-label="Platform help assistant">
      <div className="drawer-head">
        <div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>Ask the platform</div>
          <div className="tiny dim">{canAsk ? `${provider.label} / ${state.settings.model}` : 'local search mode (no model set)'}</div>
        </div>
        <button className="ghost sm" onClick={() => setOpen(false)}>Close</button>
      </div>
      <div className="drawer-body">
        {entries.length === 0 && (
          <div className="msg note">
            Ask anything: code, infrastructure, general knowledge, study questions, your day. Free mode answers through {provider.label} with
            no key of your own. When the question is about the topic you have open it also reads this platform's lesson notes and cites their
            sources. It has no live data, so it will say plainly when something needs a live check.
          </div>
        )}
        {entries.map((entry, i) => (
          <div key={i}>
            <div className={`msg ${entry.role}`} style={{ whiteSpace: 'pre-wrap' }}>
              {entry.role === 'assistant' ? plainAnswer(entry.text) : entry.text}
            </div>
            {entry.passages && entry.passages.length > 0 && <PassageList passages={entry.passages} />}
          </div>
        ))}
        {busy && <div className="msg note">Asking {provider.label}...</div>}
      </div>
      <div className="drawer-foot">
        <input
          value={input}
          placeholder="Ask about a topic, a mistake, a quiz answer..."
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') void ask(); }}
        />
        <button className="primary" onClick={() => void ask()} disabled={busy || input.trim().length === 0}>Ask</button>
      </div>
    </div>
  );
}
