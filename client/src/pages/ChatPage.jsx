import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import Sidebar from '../components/Sidebar';
import MessageList from '../components/MessageList';
import Composer from '../components/Composer';

export default function ChatPage() {
  const { id: routeId } = useParams();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [conversations, setConversations] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [messages, setMessages] = useState([]);
  const [title, setTitle] = useState('New chat');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [convLoading, setConvLoading] = useState(false);
  const [banner, setBanner] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Set when /chat/send creates a conversation, so the route change doesn't refetch it.
  const skipFetchFor = useRef(null);

  const loadHistory = useCallback(async () => {
    try {
      const { data } = await api.get('/chat/history');
      setConversations(data);
    } catch (err) {
      setBanner(errorMessage(err, 'Could not load your conversations.'));
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Load the selected conversation whenever the URL changes.
  useEffect(() => {
    if (!routeId) {
      setMessages([]);
      setTitle('New chat');
      return;
    }
    if (skipFetchFor.current === routeId) {
      skipFetchFor.current = null;
      return;
    }
    let cancelled = false;
    setConvLoading(true);
    setBanner('');
    api
      .get(`/chat/history/${routeId}`)
      .then(({ data }) => {
        if (cancelled) return;
        setMessages(data.messages);
        setTitle(data.title);
      })
      .catch((err) => {
        if (cancelled) return;
        setBanner(errorMessage(err, 'Could not open that conversation.'));
        navigate('/', { replace: true });
      })
      .finally(() => !cancelled && setConvLoading(false));
    return () => {
      cancelled = true;
    };
  }, [routeId, navigate]);

  const send = async (override) => {
    const text = (override ?? input).trim();
    if (!text || sending) return;
    setBanner('');
    setMessages((m) => [...m, { role: 'user', content: text }]);
    setInput('');
    setSending(true);
    try {
      const { data } = await api.post('/chat/send', { message: text, conversationId: routeId || null });
      setMessages(data.messages);
      setTitle(data.title);
      if (data.conversationId !== routeId) {
        skipFetchFor.current = data.conversationId;
        navigate(`/c/${data.conversationId}`, { replace: Boolean(routeId) });
      }
      loadHistory();
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', content: errorMessage(err), error: true }]);
    } finally {
      setSending(false);
    }
  };

  const openConversation = (id) => {
    setSidebarOpen(false);
    if (id !== routeId) navigate(`/c/${id}`);
  };

  const newChat = () => {
    setSidebarOpen(false);
    setInput('');
    navigate('/');
  };

  const deleteConversation = async (id) => {
    if (!window.confirm('Delete this conversation? This cannot be undone.')) return;
    try {
      await api.delete(`/chat/history/${id}`);
      setConversations((list) => list.filter((c) => c.id !== id));
      if (id === routeId) navigate('/', { replace: true });
    } catch (err) {
      setBanner(errorMessage(err, 'Could not delete the conversation.'));
    }
  };

  const onLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="chat-layout">
      <Sidebar
        open={sidebarOpen}
        conversations={conversations}
        activeId={routeId}
        loading={historyLoading}
        user={user}
        onNew={newChat}
        onSelect={openConversation}
        onDelete={deleteConversation}
        onLogout={onLogout}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="chat-main">
        <header className="chat-header">
          <button className="btn-menu" onClick={() => setSidebarOpen(true)} aria-label="Open conversations">☰</button>
          <h1 className="chat-title" title={title}>{title}</h1>
        </header>

        {banner && (
          <div className="banner" role="alert">
            {banner}
            <button onClick={() => setBanner('')} aria-label="Dismiss">×</button>
          </div>
        )}

        <section className="chat-body">
          {convLoading ? (
            <div className="center-fill"><div className="spinner" /></div>
          ) : (
            <MessageList messages={messages} typing={sending} onSuggestion={(s) => send(s)} />
          )}
        </section>

        <footer className="chat-footer">
          <Composer value={input} onChange={setInput} onSend={() => send()} disabled={sending || convLoading} />
          <p className="disclaimer">AI responses may be inaccurate. Don't share passwords or payment details.</p>
        </footer>
      </main>
    </div>
  );
}
