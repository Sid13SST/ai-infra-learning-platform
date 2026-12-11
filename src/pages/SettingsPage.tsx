import { useMemo, useRef, useState } from 'react';
import { useApp } from '../store/state';
import { makePlan } from '../store/selectors';
import { providers } from '../ai/providers';
import { topics } from '../data/curriculum';
import { fmtShort, todayIso } from '../store/dates';
import { Pill } from '../components/ui';

export function SettingsPage() {
  const { state, setSettings, setTopicDelay, importState, resetAll } = useApp();
  const plan = useMemo(() => makePlan(state), [state.settings]);
  const [importMessage, setImportMessage] = useState('');
  const [delayTopic, setDelayTopic] = useState(topics[0].id);
  const [delayDays, setDelayDays] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const provider = providers[state.settings.provider];

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ai-infra-progress-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importFile = async (file: File) => {
    const text = await file.text();
    setImportMessage(importState(text));
  };

  return (
    <div className="page">
      <div className="topbar">
        <div>
          <div className="eyebrow">Control</div>
          <h1>Settings</h1>
          <div className="sub">Everything is stored in this browser. Export regularly; nothing leaves the device unless you ask the assistant a question.</div>
        </div>
      </div>

      <div className="grid grid-2">
        <section className="section"><div className="section-head"><span className="section-title">Study plan</span></div>
          <label className="field">
            <span>Start date (the plan generates 24 weeks from here)</span>
            <input type="date" value={state.settings.startDate} onChange={(event) => setSettings({ startDate: event.target.value })} />
          </label>
          {state.settings.startDate !== todayIso() && (
            <div className="row" style={{ marginTop: -8, marginBottom: 14 }}>
              <button className="sm" onClick={() => setSettings({ startDate: todayIso(), shiftDays: 0 })}>Start the plan today</button>
              <span className="tiny dim">moves every deadline to the new date</span>
            </div>
          )}
          <label className="field">
            <span>Hours per study day</span>
            <input type="number" min={1} max={12} step={0.5} value={state.settings.hoursPerDay} onChange={(event) => setSettings({ hoursPerDay: Number(event.target.value) })} />
          </label>
          <label className="field">
            <span>Study days per week</span>
            <input type="number" min={1} max={7} value={state.settings.daysPerWeek} onChange={(event) => setSettings({ daysPerWeek: Number(event.target.value) })} />
          </label>
          <label className="field">
            <span>Weekly target hours</span>
            <input type="number" min={1} max={60} value={state.settings.weeklyTargetHours} onChange={(event) => setSettings({ weeklyTargetHours: Number(event.target.value) })} />
          </label>
          <label className="field" style={{ marginBottom: 0 }}>
            <span>Shift the whole plan (days)</span>
            <input type="number" min={-60} max={60} value={state.settings.shiftDays} onChange={(event) => setSettings({ shiftDays: Number(event.target.value) })} />
          </label>
        </section>

        <section className="section"><div className="section-head"><span className="section-title">Deadline adjustments</span></div>
          <p className="small muted">
            Move one topic without moving the rest. Use it when a topic needs longer, not to silence an overdue marker.
          </p>
          <label className="field">
            <span>Topic</span>
            <select value={delayTopic} onChange={(event) => setDelayTopic(event.target.value)}>
              {topics.map((topic) => (
                <option key={topic.id} value={topic.id}>W{topic.week} · {topic.title}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Extra days for this topic</span>
            <input type="number" min={-30} max={60} value={delayDays} onChange={(event) => setDelayDays(Number(event.target.value))} />
          </label>
          <div className="row">
            <button onClick={() => setTopicDelay(delayTopic, delayDays)}>Apply delay</button>
            <span className="tiny dim">planned {plan.topicDue[delayTopic] ? fmtShort(plan.topicDue[delayTopic]) : '-'}</span>
          </div>
          {Object.keys(state.settings.topicDelay).length > 0 && (
            <div className="stack" style={{ marginTop: 14 }}>
              <div className="tiny muted">Active delays</div>
              {Object.entries(state.settings.topicDelay).map(([topicId, days]) => (
                <div className="row-between" key={topicId}>
                  <span className="small">{topics.find((t) => t.id === topicId)?.title ?? topicId}</span>
                  <div className="row">
                    <span className="tiny mono">{days > 0 ? `+${days}` : days}d</span>
                    <button className="sm ghost" onClick={() => setTopicDelay(topicId, 0)}>clear</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="section"><div className="section-head"><span className="section-title">Help assistant</span></div>
        <p className="small muted">
          Free mode works with no key: the question goes to a small proxy that holds the OpenRouter key, so nothing secret is stored
          in this browser or in the repository. A key of your own is optional, stored only in this browser's local storage, and used
          when the free models are rate limited. Without either, the assistant searches the platform content locally and shows you the passages.
        </p>
        <div className="grid grid-2">
          <div>
            <label className="field">
              <span>Provider</span>
              <select
                value={state.settings.provider}
                onChange={(event) => {
                  const id = event.target.value as 'openrouter' | 'sarvam';
                  setSettings({ provider: id, model: providers[id].defaultModel });
                }}
              >
                <option value="openrouter">OpenRouter free (no key needed)</option>
                <option value="sarvam">Sarvam AI (your own key)</option>
              </select>
            </label>
            <label className="field">
              <span>Model name</span>
              <input value={state.settings.model} onChange={(event) => setSettings({ model: event.target.value })} placeholder={provider.defaultModel} />
            </label>
          </div>
          <div>
            <label className="field">
              <span>API key ({provider.label}), optional</span>
              <input
                type="password"
                value={state.settings.apiKey}
                placeholder="paste your key"
                onChange={(event) => setSettings({ apiKey: event.target.value })}
              />
            </label>
            <div className="row wrap">
              <Pill tone={state.settings.apiKey ? 'ok' : 'dim'}>{state.settings.apiKey ? 'key set in this browser' : 'no key, free mode'}</Pill>
              <button className="sm ghost" onClick={() => setSettings({ apiKey: '' })}>Clear key</button>
            </div>
            <p className="tiny dim" style={{ marginTop: 8 }}>{provider.keyHelp}</p>
          </div>
        </div>
        <p className="tiny dim">
          The assistant answers any question. When the question is about the topic you have open it also reads this platform's lesson notes
          and cites their sources, but it is not limited to them. It has no live data, so it says plainly when something needs a live check
          instead of inventing a figure. Free models allow 20 requests a minute and 50 a day; when that runs out, or the proxy cannot be
          reached, it falls back to local search over the platform content.
        </p>
      </section>

      <section className="section"><div className="section-head"><span className="section-title">Your data</span></div>
        <div className="row wrap">
          <button className="primary" onClick={exportJson}>Export progress (JSON)</button>
          <button onClick={() => fileRef.current?.click()}>Import progress</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importFile(file);
            }}
          />
          <button
            className="danger"
            onClick={() => {
              if (window.confirm('Reset all progress in this browser? Export first if you want a copy.')) resetAll();
            }}
          >
            Reset everything
          </button>
        </div>
        {importMessage && <p className="small muted" style={{ marginTop: 10 }}>{importMessage}</p>}
        <p className="tiny dim" style={{ marginTop: 10 }}>
          Progress, answers, scores, deadlines and settings live in localStorage under a single key. Export writes a JSON file you own;
          import restores it on any machine. The assistant key travels with the export, so remove it before sharing a file.
        </p>
      </section>
    </div>
  );
}
