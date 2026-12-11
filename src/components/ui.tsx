import React from 'react';
import type { Source } from '../types';
import { LEVEL_SHORT } from '../store/mastery';

export function Card({ children, className = '', title, right, style }: { children: React.ReactNode; className?: string; title?: string; right?: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div className={`card ${className}`} style={style}>
      {(title || right) && (
        <div className="card-head">
          {title && <div className="card-title">{title}</div>}
          {right}
        </div>
      )}
      {children}
    </div>
  );
}

export function Pill({ children, tone = '' }: { children: React.ReactNode; tone?: '' | 'accent' | 'ok' | 'warn' | 'danger' | 'teal' | 'dim' }) {
  return <span className={`pill ${tone}`}>{children}</span>;
}

export function Bar({ value, tone = '' }: { value: number; tone?: '' | 'teal' | 'ok' }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={`bar ${tone}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

export function MasteryBadge({ level }: { level: number }) {
  const tone = level === 0 ? 'dim' : level <= 2 ? 'warn' : level <= 4 ? 'teal' : 'ok';
  return <Pill tone={tone}>{LEVEL_SHORT[level] ?? 'Not started'}</Pill>;
}

export function SourceList({ sources, note }: { sources: Source[]; note?: string }) {
  if (!sources.length) {
    return <p className="small dim">No sources recorded yet. Sources are added with the lesson.</p>;
  }
  return (
    <div className="source-list">
      {sources.map((source) => (
        <div className="source-item" key={source.url}>
          <span className="source-type">{source.type === 'official-docs' ? 'docs' : source.type}</span>
          <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
          <span className="tiny dim">checked {source.checked}</span>
        </div>
      ))}
      {note && <p className="tiny dim" style={{ margin: '4px 0 0' }}>{note}</p>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Stat({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: string; tone?: '' | 'accent' | 'ok' | 'warn' | 'danger' | 'teal' }) {
  return (
    <div className="card">
      <div className="card-title">{label}</div>
      <div className="card-value" style={tone ? { color: `var(--${tone})` } : undefined}>{value}</div>
      {sub && <div className="tiny muted">{sub}</div>}
    </div>
  );
}

/** Minimal inline formatting: `code` and **bold**, nothing else. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter((part) => part !== '');
  return (
    <>
      {parts.map((part, index) => {
        if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) return <code key={index}>{part.slice(1, -1)}</code>;
        if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
        return <span key={index}>{part}</span>;
      })}
    </>
  );
}

/** Renders text that may contain ``` fenced code blocks. */
export function PromptText({ text, className = 'small' }: { text: string; className?: string }) {
  const parts = text.split(/```(?:[a-z]+)?\n?([\s\S]*?)```/g);
  return (
    <>
      {parts.map((part, index) => {
        if (index % 2 === 1) return <pre key={index}><code>{part.replace(/\n$/, '')}</code></pre>;
        if (!part.trim()) return null;
        return <p className={className} key={index} style={{ whiteSpace: 'pre-wrap' }}><Rich text={part.trim()} /></p>;
      })}
    </>
  );
}
