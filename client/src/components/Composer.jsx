import { useEffect, useRef } from 'react';

export default function Composer({ value, onChange, onSend, disabled }) {
  const ref = useRef(null);

  // Auto-grow the textarea up to a max height.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  useEffect(() => {
    if (!disabled) ref.current?.focus();
  }, [disabled]);

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onSend();
    }
  };

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
    >
      <textarea
        ref={ref}
        rows={1}
        placeholder="Type your message…  (Enter to send, Shift+Enter for a new line)"
        value={value}
        maxLength={4000}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        aria-label="Message"
      />
      <button className="btn-send" type="submit" disabled={disabled || !value.trim()} aria-label="Send message">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
          <path d="M3 20.5 21 12 3 3.5l2.5 7.5L15 12l-9.5 1z" fill="currentColor" />
        </svg>
      </button>
    </form>
  );
}
