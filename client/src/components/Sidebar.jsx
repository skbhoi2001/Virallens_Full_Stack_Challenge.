function formatDate(iso) {
  const d = new Date(iso);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export default function Sidebar({ open, conversations, activeId, loading, user, onNew, onSelect, onDelete, onLogout, onClose }) {
  return (
    <>
      <div className={`backdrop ${open ? 'show' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-top">
          <div className="brand"><span className="brand-mark" aria-hidden>✦</span> Support Agent</div>
          <button className="btn-new" onClick={onNew}>+ New chat</button>
        </div>

        <nav className="conv-list" aria-label="Past conversations">
          {loading && conversations.length === 0 && <div className="muted small pad">Loading…</div>}
          {!loading && conversations.length === 0 && <div className="muted small pad">No conversations yet.</div>}
          {conversations.map((c) => (
            <div key={c.id} className={`conv-item ${c.id === activeId ? 'active' : ''}`}>
              <button className="conv-open" onClick={() => onSelect(c.id)} title={c.title}>
                <span className="conv-title">{c.title}</span>
                <span className="conv-date">{formatDate(c.updatedAt)}</span>
              </button>
              <button
                className="conv-delete"
                aria-label={`Delete conversation ${c.title}`}
                onClick={() => onDelete(c.id)}
              >
                ×
              </button>
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="user-email" title={user?.email}>{user?.email}</div>
          <button className="btn-ghost" onClick={onLogout}>Log out</button>
        </div>
      </aside>
    </>
  );
}
