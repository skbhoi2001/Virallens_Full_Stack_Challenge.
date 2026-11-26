import { useEffect, useRef } from 'react';

const SUGGESTIONS = [
  'How do I reset my password?',
  'I was charged twice for my order.',
  'What is your refund policy?',
  'My package has not arrived yet.',
];

export default function MessageList({ messages, typing, onSuggestion }) {
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, typing]);

  if (messages.length === 0 && !typing) {
    return (
      <div className="empty-state">
        <div className="empty-icon" aria-hidden>✦</div>
        <h2>How can I help you today?</h2>
        <p className="muted">Ask anything about orders, billing, accounts or products.</p>
        <div className="suggestions">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => onSuggestion(s)}>{s}</button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="messages" aria-live="polite">
      {messages.map((m, i) => (
        <div key={m.id || i} className={`msg ${m.role} ${m.error ? 'error' : ''}`}>
          {m.role === 'assistant' && <div className="avatar" aria-hidden>✦</div>}
          <div className="bubble">{m.content}</div>
        </div>
      ))}
      {typing && (
        <div className="msg assistant">
          <div className="avatar" aria-hidden>✦</div>
          <div className="bubble typing" aria-label="Assistant is typing">
            <span /><span /><span />
          </div>
        </div>
      )}
      <div ref={endRef} />
    </div>
  );
}
