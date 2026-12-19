import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  ArrowUp,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckSquare,
  Compass,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  Layers,
  Link2,
  Mail,
  MessageSquare,
  Mic,
  Monitor,
  Paperclip,
  Plane,
  Plus,
  Radio,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import './Assistant.css';

const modes = [
  ['Ask', Sparkles],
  ['Travel', Compass],
  ['Web', Globe],
  ['Write', FileText],
  ['Plan', CheckSquare],
];

const generalIdeas = [
  { icon: Compass, title: 'A little less planning.', text: 'Plan a three-day escape from New York on a $600 budget.', mode: 'Travel', label: 'Make room for a getaway' },
  { icon: FileText, title: 'Get past the blank page.', text: 'Help me write a clear project proposal. Ask me what you need to know first.', mode: 'Write', label: 'Create something good' },
  { icon: CheckSquare, title: 'Untangle your to-do list.', text: 'Help me prioritize my week. Ask about my deadlines and commitments.', mode: 'Plan', label: 'Bring your week into focus' },
];

const travelIdeas = [
  { icon: Compass, title: 'Best time to visit Japan?', text: 'Best time to visit Japan?', mode: 'Travel', label: 'Seasonal tips & guides' },
  { icon: Plane, title: 'Weekend from NYC', text: 'Affordable weekend trips from NYC', mode: 'Travel', label: 'Routes, stays & ideas' },
  { icon: Globe, title: 'Work from anywhere', text: 'Work-from-anywhere essentials', mode: 'Travel', label: 'Remote gear & destinations' },
];

const connections = [
  ['Email', Mail, 'Draft messages here. Gmail and Outlook account access is not connected.'],
  ['Calendar', CalendarDays, 'Plan your schedule here. Reading and updating your calendar requires an integration.'],
  ['Cloud files', FileText, 'Attach local text files, images, or screen snapshots now. Drive and Dropbox connections are coming later.'],
  ['Travel & booking', Compass, 'Explore Gubbu’s travel tools with confirm-first action cards. Purchases happen on booking partner sites.'],
];

const ACTION_ICONS = {
  open_flight_search: Plane,
  open_hotel_search: Compass,
  open_activity_search: Sparkles,
  open_partner_link: ExternalLink,
  navigate: ArrowUpRight,
};

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

function loadHistory() {
  try {
    const value = JSON.parse(localStorage.getItem('gubbu-conversations') || '[]');
    return Array.isArray(value)
      ? value.filter((c) => c.id && typeof c.title === 'string' && Array.isArray(c.messages)).slice(0, 20)
      : [];
  } catch {
    return [];
  }
}

function serializeHistory(history) {
  return history.slice(0, 20).map((conv) => ({
    ...conv,
    messages: conv.messages.map((msg) => {
      if (!msg.image) return msg;
      const { data: _omitted, ...restImage } = msg.image;
      return { ...msg, image: { ...restImage, persisted: false } };
    }),
  }));
}

function stripMarkdownForSpeech(text) {
  return String(text || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`#>~]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

async function readScreenSnapshot() {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error('Screen capture is not supported in this browser. Attach or paste a screenshot instead.');
  }
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: { cursor: 'always' }, audio: false });
  try {
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Could not read screen stream.'));
    });
    await video.play();
    const maxWidth = 1280;
    const scale = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    const [, base64 = ''] = dataUrl.split(',', 2);
    return {
      name: `screen-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.jpg`,
      mime_type: 'image/jpeg',
      data: base64,
      previewUrl: dataUrl,
    };
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}

export function Assistant({ initialQuery = '', initialMode = '', autoListen = false, modal = false, onClose = null }) {
  const location = useLocation();
  const navigate = useNavigate();

  const searchParams = new URLSearchParams(location.search);
  const urlQuery = modal ? '' : (searchParams.get('q') || '');
  const urlMode = modal ? '' : (searchParams.get('mode') || '');
  const urlVoice = modal ? false : (searchParams.get('voice') === '1');

  const resolvedInitialMode = (() => {
    const candidate = initialMode || urlMode;
    return modes.some(([name]) => name === candidate) ? candidate : 'Ask';
  })();

  const [history, setHistory] = useState(loadHistory);
  const [active, setActive] = useState(null);
  const [view, setView] = useState('Assistant');
  const [input, setInput] = useState('');
  const [mode, setMode] = useState(resolvedInitialMode);
  const [file, setFile] = useState(null);
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [error, setError] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [listening, setListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [liveVoice, setLiveVoice] = useState(false);
  const [safeMode, setSafeMode] = useState(true);
  const [pendingActionId, setPendingActionId] = useState(null);
  const [dismissedActions, setDismissedActions] = useState({});
  const [copiedIndex, setCopiedIndex] = useState(null);

  const fileInput = useRef(null);
  const textInput = useRef(null);
  const recognition = useRef(null);
  const request = useRef(null);
  const end = useRef(null);
  const liveVoiceRef = useRef(false);
  const safeModeRef = useRef(true);
  const lastEscTimeRef = useRef(0);
  const hasAutoRunRef = useRef(false);
  const hasAutoListenRef = useRef(false);
  const submitMessageRef = useRef(null);

  const conversation = history.find((c) => c.id === active);
  const messages = useMemo(() => conversation?.messages || [], [conversation?.messages]);
  const activeIdeas = mode === 'Travel' ? travelIdeas : generalIdeas;

  useEffect(() => {
    liveVoiceRef.current = liveVoice;
  }, [liveVoice]);

  useEffect(() => {
    safeModeRef.current = safeMode;
  }, [safeMode]);

  useEffect(() => {
    if (!modal) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [modal]);

  useEffect(() => {
    try {
      localStorage.setItem('gubbu-conversations', JSON.stringify(serializeHistory(history)));
    } catch {
      /* Storage may be disabled or full. */
    }
  }, [history]);

  useEffect(() => {
    end.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [history, busy, streamingText]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const emergencyStop = useCallback(() => {
    request.current?.abort();
    recognition.current?.abort?.();
    stopSpeaking();
    setListening(false);
    setInterimTranscript('');
    setLiveVoice(false);
    setBusy(false);
    setStreamingText('');
    setStatusNotice('Stopped (Esc Esc)');
    setTimeout(() => setStatusNotice(''), 2500);
  }, [stopSpeaking]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key !== 'Escape') return;
      const now = Date.now();
      if (now - lastEscTimeRef.current < 450) {
        event.preventDefault();
        emergencyStop();
        lastEscTimeRef.current = 0;
      } else {
        lastEscTimeRef.current = now;
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [emergencyStop]);

  useEffect(() => () => {
    recognition.current?.abort?.();
    request.current?.abort();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const startListening = useCallback(() => {
    const Speech = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!Speech) {
      setError('Voice input is unavailable in this browser. You can type your request instead.');
      setLiveVoice(false);
      return false;
    }
    stopSpeaking();
    const session = new Speech();
    recognition.current = session;
    session.lang = 'en-US';
    session.continuous = false;
    session.interimResults = true;

    let finalText = '';
    session.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const piece = e.results[i][0].transcript;
        if (e.results[i].isFinal) {
          finalText += ` ${piece}`;
        } else {
          interim += piece;
        }
      }
      const cleanedInterim = interim.replace(/\b(google|goo boo|gu bu)\b/gi, 'Gubbu').trim();
      setInterimTranscript(cleanedInterim);
      if (finalText.trim()) {
        const cleanedFinal = finalText.replace(/\b(google|goo boo|gu bu)\b/gi, 'Gubbu').trim();
        finalText = '';
        setInterimTranscript('');
        if (liveVoiceRef.current) {
          submitMessageRef.current?.(cleanedFinal, { fromVoice: true });
        } else {
          setInput((previous) => `${previous} ${cleanedFinal}`.trim());
        }
      }
    };
    session.onend = () => {
      setListening(false);
      setInterimTranscript('');
    };
    session.onerror = (evt) => {
      setListening(false);
      setInterimTranscript('');
      if (evt?.error !== 'aborted' && evt?.error !== 'no-speech') {
        setError('Microphone unavailable. Check your browser microphone permission.');
      }
    };
    try {
      session.start();
      setListening(true);
      setError('');
      return true;
    } catch {
      setError('Voice input could not start. Please try again.');
      return false;
    }
  }, [stopSpeaking]);

  const speakText = useCallback((text, { resumeAfter = false } = {}) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    const clean = stripMarkdownForSpeech(text);
    if (!clean) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => {
      setSpeaking(false);
      if (resumeAfter && liveVoiceRef.current) {
        setTimeout(() => {
          if (liveVoiceRef.current) startListening();
        }, 450);
      }
    };
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, [startListening]);

  function dictate() {
    if (listening) {
      recognition.current?.stop();
      setListening(false);
      setInterimTranscript('');
      return;
    }
    startListening();
  }

  function toggleLiveVoice() {
    if (liveVoice) {
      setLiveVoice(false);
      liveVoiceRef.current = false;
      recognition.current?.stop();
      stopSpeaking();
      setListening(false);
      setInterimTranscript('');
      return;
    }
    setLiveVoice(true);
    liveVoiceRef.current = true;
    startListening();
  }

  function newChat() {
    if (busy) return;
    setActive(null);
    setView('Assistant');
    setInput('');
    setFile(null);
    setImage(null);
    setError('');
    setPendingActionId(null);
    setDismissedActions({});
  }

  async function processImageFile(chosen) {
    if (!ALLOWED_IMAGE_TYPES.has(chosen.type)) {
      setError('Choose a PNG, JPEG, or WebP image.');
      return;
    }
    if (chosen.size > MAX_IMAGE_BYTES) {
      setError('Image must be smaller than 4 MB.');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(chosen);
      const [, base64 = ''] = dataUrl.split(',', 2);
      setImage({ name: chosen.name || 'screenshot.png', mime_type: chosen.type, data: base64, previewUrl: dataUrl });
      setError('');
    } catch {
      setError('This image could not be read. Try another file.');
    }
  }

  async function attach(event) {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen) return;
    if (chosen.type.startsWith('image/')) {
      await processImageFile(chosen);
      return;
    }
    if (!/\.(txt|md|csv)$/i.test(chosen.name) || chosen.size > 50000) {
      setError('Choose a .txt/.md/.csv file (<50 KB) or a PNG/JPEG/WebP image (<4 MB).');
      return;
    }
    try {
      setFile({ name: chosen.name, content: await chosen.text() });
      setError('');
    } catch {
      setError('This file could not be read. Try another file.');
    }
  }

  async function handlePaste(event) {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          event.preventDefault();
          await processImageFile(blob);
          return;
        }
      }
    }
  }

  async function captureScreen() {
    setError('');
    try {
      const snapshot = await readScreenSnapshot();
      setImage(snapshot);
      setStatusNotice('Screen snapshot attached');
      setTimeout(() => setStatusNotice(''), 2500);
    } catch (failure) {
      if (failure?.name !== 'AbortError' && failure?.name !== 'NotAllowedError') {
        setError(failure.message || 'Could not capture screen snapshot.');
      }
    }
  }

  async function executeAction(action) {
    if (!action?.url) return;
    setPendingActionId(null);
    if (action.external) {
      window.open(action.url, '_blank', 'noopener,noreferrer');
    } else {
      if (modal && onClose) onClose();
      navigate(action.url);
    }
  }

  function handleActionClick(action, key) {
    if (safeModeRef.current || action.requires_confirmation) {
      if (pendingActionId === key) {
        executeAction(action);
      } else {
        setPendingActionId(key);
      }
      return;
    }
    executeAction(action);
  }

  async function copyAnswer(text, index) {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex((prev) => (prev === index ? null : prev)), 2000);
    } catch {
      setError('Copy failed. You can select and copy the text manually.');
    }
  }

  const submitMessage = useCallback(async (rawText, { fromVoice = false, overrideMode = null } = {}) => {
    const trimmed = String(rawText ?? input).trim();
    if ((!trimmed && !image) || busy) return;

    recognition.current?.stop();
    stopSpeaking();
    const id = active || crypto.randomUUID();
    const usedMode = overrideMode || mode;
    const userMessage = {
      role: 'user',
      content: trimmed || 'Please analyze the attached screenshot and suggest next steps.',
      ...(file ? { attachment: file } : {}),
      ...(image ? { image } : {}),
    };
    const next = [...messages, userMessage];

    setHistory((previous) => [
      { id, title: conversation?.title || userMessage.content.slice(0, 65), messages: next },
      ...previous.filter((c) => c.id !== id),
    ].slice(0, 20));
    setActive(id);
    setInput('');
    setFile(null);
    setImage(null);
    setBusy(true);
    setStreamingText('');
    setError('');
    setPendingActionId(null);

    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 60000);

    try {
      const base = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? '/api-proxy' : 'https://api.gubbu.io');
      const payloadMessages = next.map((m) => ({
        role: m.role,
        content: m.content + (m.attachment ? `\n\nAttached document (${m.attachment.name}):\n${m.attachment.content}` : ''),
        ...(m.image?.data && m.image?.mime_type ? { image: { mime_type: m.image.mime_type, data: m.image.data } } : {}),
      }));

      const response = await fetch(`${base}/assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          mode: usedMode,
          messages: payloadMessages,
          stream: true,
          dry_run: safeModeRef.current,
          current_path: location.pathname,
        }),
      });

      const contentType = response.headers?.get?.('content-type') || '';
      let assistantMessage = null;

      if (response.ok && contentType.includes('text/event-stream') && response.body?.getReader) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';
        let finalMeta = {};

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() || '';
          for (const part of parts) {
            const line = part.split('\n').find((l) => l.startsWith('data:'));
            if (!line) continue;
            let evt;
            try {
              evt = JSON.parse(line.slice(5).trim());
            } catch {
              continue;
            }
            if (evt.type === 'delta' && evt.text) {
              accumulated += evt.text;
              setStreamingText(accumulated);
            } else if (evt.type === 'meta') {
              finalMeta = { ...finalMeta, capabilities: evt.capabilities, grounded: evt.grounded, rag: evt.rag };
            } else if (evt.type === 'done') {
              accumulated = evt.answer || accumulated;
              finalMeta = {
                capabilities: evt.capabilities || finalMeta.capabilities,
                grounded: evt.grounded ?? finalMeta.grounded,
                rag: evt.rag || finalMeta.rag,
                actions: evt.actions || [],
              };
            } else if (evt.type === 'error') {
              throw new Error(evt.error || 'Streaming failed.');
            }
          }
        }

        if (!accumulated) throw new Error('The assistant returned an empty response.');
        assistantMessage = {
          role: 'assistant',
          content: accumulated,
          capabilities: finalMeta.capabilities,
          grounded: finalMeta.grounded,
          rag: finalMeta.rag,
          actions: finalMeta.actions || [],
        };
      } else {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.answer) {
          throw new Error(data.error || 'The assistant is unavailable. Check the API configuration and try again.');
        }
        assistantMessage = {
          role: 'assistant',
          content: data.answer,
          capabilities: data.capabilities,
          grounded: data.grounded,
          rag: data.rag,
          actions: data.actions || [],
        };
      }

      setStreamingText('');
      setHistory((previous) => previous.map((c) => (
        c.id === id ? { ...c, messages: [...next, assistantMessage] } : c
      )));

      if (fromVoice || liveVoiceRef.current) {
        speakText(assistantMessage.content, { resumeAfter: liveVoiceRef.current });
      }
    } catch (failure) {
      setStreamingText('');
      if (failure?.name === 'AbortError') {
        setError('The request timed out. Please try again.');
      } else {
        setError(failure.message);
      }
      setInput(userMessage.content);
      setFile(userMessage.attachment || null);
      setImage(userMessage.image || null);
      setHistory((previous) => previous.map((c) => (c.id === id ? { ...c, messages } : c)));
    } finally {
      clearTimeout(timeout);
      setBusy(false);
      request.current = null;
    }
  }, [active, busy, conversation?.title, file, image, input, location.pathname, messages, mode, stopSpeaking, speakText]);

  useEffect(() => {
    submitMessageRef.current = submitMessage;
  }, [submitMessage]);

  useEffect(() => {
    const startQuery = (initialQuery || urlQuery).trim();
    if (startQuery && !hasAutoRunRef.current) {
      hasAutoRunRef.current = true;
      submitMessage(startQuery, { overrideMode: resolvedInitialMode });
    }
  }, [initialQuery, urlQuery, resolvedInitialMode, submitMessage]);

  useEffect(() => {
    if ((autoListen || urlVoice) && !hasAutoListenRef.current) {
      hasAutoListenRef.current = true;
      setLiveVoice(true);
      liveVoiceRef.current = true;
      startListening();
    }
  }, [autoListen, urlVoice, startListening]);

  function submit(event) {
    event.preventDefault();
    submitMessage(input, { fromVoice: false });
  }

  return (
    <div className={`gubbu-workspace ${modal ? 'workspace-modal' : ''}`} role={modal ? 'dialog' : undefined} aria-modal={modal ? 'true' : undefined} aria-label={modal ? 'Gubbu Assistant' : undefined}>
      <aside className="assistant-sidebar">
        <Link className="assistant-brand" to="/" onClick={() => { if (modal && onClose) onClose(); }} aria-label="Gubbu home">
          <span className="brand-symbol"><Layers size={23} /></span>gubbu<span className="brand-dot">.</span>
        </Link>
        <button className="new-chat" onClick={newChat} disabled={busy}><Plus size={18} /> New conversation</button>
        <nav aria-label="Workspace">
          {[['Assistant', Sparkles], ['Library', FileText], ['Connections', Link2]].map(([label, Icon]) => (
            <button key={label} className={view === label ? 'selected' : ''} onClick={() => setView(label)}>
              {createElement(Icon, { size: 18 })}{label}{label === 'Connections' && <span className="nav-count">4</span>}
            </button>
          ))}
        </nav>
        <div className="recent-heading">Recent conversations</div>
        <div className="recent-list">
          {history.length === 0 ? (
            <p>Your next idea starts here.</p>
          ) : (
            history.map((c) => (
              <button
                disabled={busy}
                key={c.id}
                className={active === c.id ? 'active-conversation' : ''}
                onClick={() => { setActive(c.id); setView('Assistant'); setError(''); }}
              >
                <MessageSquare size={15} /><span>{c.title}</span>
              </button>
            ))
          )}
        </div>
        <div className="sidebar-bottom">
          <Link to="/travel" onClick={() => { if (modal && onClose) onClose(); }}>
            <Compass size={18} /> Explore Gubbu travel<ArrowUpRight size={14} />
          </Link>
          <div className="local-profile"><span>Y</span><div>Your workspace<small>Saved on this device</small></div></div>
        </div>
      </aside>

      <div className="assistant-main">
        <header className="workspace-header">
          <span>
            {view}
            <span className="header-divider">/</span>
            <span className="header-muted">{mode === 'Travel' ? 'Travel & experiences guide' : 'Your everyday AI'}</span>
          </span>
          <div className="header-controls">
            <button
              type="button"
              className={`safety-pill ${safeMode ? 'is-safe' : ''}`}
              aria-pressed={safeMode}
              onClick={() => setSafeMode((v) => !v)}
              title="When enabled, Gubbu asks you to confirm before running any navigation or partner link action."
            >
              <ShieldCheck size={14} />
              <span>{safeMode ? 'Confirm-first' : 'Direct open'}</span>
            </button>
            {statusNotice ? (
              <span className="preview-badge status-badge">{statusNotice}</span>
            ) : (
              <span className="preview-badge">{liveVoice ? 'Live voice ON' : 'Early access'}</span>
            )}
            {modal && onClose && (
              <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close assistant">
                <X size={18} />
              </button>
            )}
          </div>
        </header>

        {view === 'Assistant' ? (
          <main className={`assistant-content ${messages.length || streamingText ? 'has-messages' : ''}`}>
            {!messages.length && !streamingText ? (
              <>
                <div className="welcome-mark"><Sparkles size={30} strokeWidth={1.4} /></div>
                <p className="welcome-intro">{mode === 'Travel' ? 'Grounded in Gubbu guides.' : 'Big ideas. Everyday things.'}</p>
                <h1>{mode === 'Travel' ? <>Where are we<br />headed next?</> : <>What can we make<br />happen today?</>}</h1>
                <p className="welcome-description">
                  {mode === 'Travel'
                    ? <>Ask about destinations, itineraries, or share a screenshot.<br className="mobile-break" /> Confirm-first cards keep you in control.</>
                    : <>Think, write, talk hands-free, or share a screen snapshot.<br className="mobile-break" /> Start with whatever’s on your mind.</>}
                </p>
              </>
            ) : (
              <div className="conversation" aria-live="polite">
                {messages.map((message, index) => (
                  <article key={index} className={`conversation-message ${message.role}`}>
                    <div className="message-author">
                      {message.role === 'user' ? 'You' : <><Sparkles size={16} /> Gubbu</>}
                      {message.role === 'assistant' && (
                        <div className="message-tools">
                          <button
                            type="button"
                            aria-label="Read message aloud"
                            title="Read aloud"
                            onClick={() => speakText(message.content)}
                          >
                            <Volume2 size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label="Copy message"
                            title="Copy"
                            onClick={() => copyAnswer(message.content, index)}
                          >
                            {copiedIndex === index ? <Check size={14} /> : <Copy size={14} />}
                          </button>
                        </div>
                      )}
                    </div>
                    {message.attachment && <div className="attachment-label"><Paperclip size={14} />{message.attachment.name}</div>}
                    {message.image && (
                      message.image.previewUrl ? (
                        <div className="message-image-wrap">
                          <img src={message.image.previewUrl} alt={message.image.name || 'Shared screenshot'} className="message-image" />
                          <span className="attachment-label"><ImageIcon size={13} />{message.image.name}</span>
                        </div>
                      ) : (
                        <div className="attachment-label"><ImageIcon size={14} />{message.image.name || 'Screenshot'} (not stored locally)</div>
                      )
                    )}
                    <ReactMarkdown>{message.content}</ReactMarkdown>

                    {message.actions?.length > 0 && (
                      <div className="action-cards" aria-label="Suggested actions">
                        {message.actions.map((action, aIdx) => {
                          const actionKey = `${index}-${action.id || aIdx}`;
                          if (dismissedActions[actionKey]) return null;
                          const Icon = ACTION_ICONS[action.type] || ExternalLink;
                          const confirming = pendingActionId === actionKey;
                          return (
                            <div key={actionKey} className={`action-card ${confirming ? 'is-confirming' : ''}`}>
                              <span className="action-icon"><Icon size={16} /></span>
                              <div className="action-meta">
                                <strong>{action.label}</strong>
                                <small>{action.description || action.url}</small>
                              </div>
                              <div className="action-btns">
                                {confirming ? (
                                  <>
                                    <button type="button" className="action-confirm" onClick={() => executeAction(action)}>
                                      Confirm {action.external ? 'open' : 'go'}
                                    </button>
                                    <button type="button" className="action-dismiss" onClick={() => setPendingActionId(null)}>
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button type="button" className="action-run" onClick={() => handleActionClick(action, actionKey)}>
                                      {safeMode || action.requires_confirmation ? 'Review & run' : (action.external ? 'Open' : 'Go')}
                                    </button>
                                    <button
                                      type="button"
                                      className="action-dismiss"
                                      aria-label={`Dismiss ${action.label}`}
                                      onClick={() => setDismissedActions((prev) => ({ ...prev, [actionKey]: true }))}
                                    >
                                      <X size={13} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {message.rag?.top?.length > 0 && (
                      <div className="rag-sources" aria-label="Grounded guides">
                        <span>Sources:</span>
                        {message.rag.top.map((doc, dIdx) => (
                          <a key={dIdx} href={doc.url} target="_blank" rel="noopener noreferrer">
                            {doc.title || 'Guide'}
                          </a>
                        ))}
                      </div>
                    )}

                    {message.capabilities?.length > 0 && (
                      <div className="route-label">Working with: {message.capabilities.join(', ')}</div>
                    )}
                  </article>
                ))}

                {streamingText && (
                  <article className="conversation-message assistant is-streaming">
                    <div className="message-author"><Sparkles size={16} /> Gubbu</div>
                    <ReactMarkdown>{streamingText}</ReactMarkdown>
                  </article>
                )}
              </div>
            )}

            {busy && !streamingText && <p className="thinking" role="status"><Sparkles size={16} /> Gubbu is thinking…</p>}

            {(listening || interimTranscript) && (
              <div className="voice-live-bar" role="status">
                <Radio size={15} className="pulse-dot" />
                <span>{interimTranscript || (liveVoice ? 'Live voice active — speak naturally…' : 'Listening…')}</span>
              </div>
            )}

            <form className="universal-composer" onSubmit={submit}>
              {(file || image) && (
                <div className="composer-attachments">
                  {file && (
                    <div className="attachment-label">
                      <FileText size={14} />{file.name}
                      <button type="button" aria-label="Remove attachment" onClick={() => setFile(null)}><X size={14} /></button>
                    </div>
                  )}
                  {image && (
                    <div className="image-chip">
                      {image.previewUrl && <img src={image.previewUrl} alt="Snapshot preview" />}
                      <span>{image.name}</span>
                      <button type="button" aria-label="Remove image" onClick={() => setImage(null)}><X size={14} /></button>
                    </div>
                  )}
                </div>
              )}
              <textarea
                ref={textInput}
                aria-label="Ask Gubbu"
                placeholder={mode === 'Travel' ? 'Ask about flights, hotels, or itineraries… (or paste a screenshot)' : 'Ask anything, paste a screenshot, or give me something to do…'}
                value={input}
                maxLength={12000}
                disabled={busy}
                onPaste={handlePaste}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    if ((input.trim() || image) && !busy) e.currentTarget.form.requestSubmit();
                  }
                }}
              />
              <div className="composer-toolbar">
                <div className="mode-picker">
                  {modes.map(([label, Icon]) => (
                    <button
                      type="button"
                      key={label}
                      disabled={busy}
                      aria-pressed={mode === label}
                      onClick={() => setMode(label)}
                      className={mode === label ? 'chosen-mode' : ''}
                    >
                      {createElement(Icon, { size: 15 })}{label}
                    </button>
                  ))}
                </div>
                <div className="composer-actions">
                  <input ref={fileInput} type="file" accept=".txt,.md,.csv,image/png,image/jpeg,image/webp" hidden onChange={attach} />
                  <button type="button" disabled={busy} aria-label="Attach file or image" title="Attach text (.txt/.md/.csv) or image" onClick={() => fileInput.current.click()}>
                    <Paperclip size={18} />
                  </button>
                  <button type="button" disabled={busy} aria-label="Capture screen snapshot" title="Share a single screen snapshot (privacy-first)" onClick={captureScreen}>
                    <Monitor size={18} />
                  </button>
                  {speaking && (
                    <button type="button" aria-label="Stop speaking" title="Stop speaking" className="is-speaking" onClick={stopSpeaking}>
                      <VolumeX size={18} />
                    </button>
                  )}
                  <button type="button" disabled={busy} aria-label={listening ? 'Stop listening' : 'Voice input'} aria-pressed={listening} title="Voice input" onClick={dictate}>
                    <Mic size={18} />
                  </button>
                  <button type="button" aria-label={liveVoice ? 'Disable live voice mode' : 'Enable live voice mode'} aria-pressed={liveVoice} title="Hands-free continuous voice loop" onClick={toggleLiveVoice}>
                    <Radio size={18} />
                  </button>
                  {busy ? (
                    <button type="button" className="send-request stop-btn" aria-label="Stop generating" title="Stop (or press Esc twice)" onClick={emergencyStop}>
                      <Square size={16} />
                    </button>
                  ) : (
                    <button className="send-request" aria-label="Send request" disabled={!input.trim() && !image}>
                      <ArrowUp size={20} />
                    </button>
                  )}
                </div>
              </div>
            </form>

            {error && <p className="assistant-error" role="alert">{error}</p>}
            <p className="composer-note">
              {mode === 'Web'
                ? 'Web mode helps prepare searches. Live browsing is not connected yet.'
                : 'Press Esc twice anytime to halt voice & generation. Screen snapshots send a single frame only.'}
            </p>

            {!messages.length && !streamingText && (
              <>
                <div className="idea-heading">
                  {mode === 'Travel' ? 'Popular travel questions' : 'A few places to start'}
                  <span>No perfect prompts needed</span>
                </div>
                <div className="starter-ideas">
                  {activeIdeas.map(({ icon: Icon, title, text, mode: ideaMode, label }) => (
                    <button
                      key={title}
                      onClick={() => {
                        setInput(text);
                        setMode(ideaMode);
                        textInput.current?.focus();
                      }}
                    >
                      <span className="idea-icon">{createElement(Icon, { size: 22, strokeWidth: 1.5 })}</span>
                      <h2>{title}</h2>
                      <p>{label}</p>
                      <ArrowUpRight className="idea-arrow" size={17} />
                    </button>
                  ))}
                </div>
                <div className="connection-teaser">
                  <span className="connection-icons"><Mail size={17} /><CalendarDays size={17} /><FileText size={17} /></span>
                  <span>A home for your tools, too.<small>Email, calendar, and cloud files are on the roadmap.</small></span>
                  <button onClick={() => setView('Connections')}>Explore connections<ArrowUpRight size={15} /></button>
                </div>
              </>
            )}
            <div ref={end} />
          </main>
        ) : (
          <main className="workspace-panel">
            <h1>{view === 'Connections' ? 'Bring your world together.' : 'Pick up where you left off.'}</h1>
            <p>{view === 'Connections' ? 'See what works today and what’s coming next.' : 'Conversations and attached text files are stored in this browser. Clear a conversation to remove its local copy.'}</p>
            {view === 'Connections' ? (
              <div className="connections-list">
                {connections.map(([name, Icon, description]) => (
                  <article key={name}>
                    {createElement(Icon, { size: 24 })}
                    <div><h2>{name}</h2><p>{description}</p></div>
                    {name === 'Travel & booking' ? (
                      <Link to="/travel" onClick={() => { if (modal && onClose) onClose(); }}>Explore<ArrowUpRight size={15} /></Link>
                    ) : (
                      <span className="connection-status">Not connected</span>
                    )}
                  </article>
                ))}
                <div className="available-tools"><Check size={18} /> Available now: AI conversation, Travel RAG, live voice loop, screen snapshots, confirm-first action cards, and local text attachments.</div>
              </div>
            ) : (
              <div className="library-list">
                {history.length ? history.map((c) => (
                  <article key={c.id}>
                    <button disabled={busy} onClick={() => { setActive(c.id); setView('Assistant'); }}>
                      <MessageSquare size={20} />
                      <span>{c.title}<small>{c.messages.length} messages · {c.messages.filter((m) => m.attachment || m.image).length} attachments</small></span>
                    </button>
                    <button
                      disabled={busy}
                      aria-label={`Delete ${c.title}`}
                      onClick={() => {
                        setHistory((previous) => previous.filter((item) => item.id !== c.id));
                        if (active === c.id) setActive(null);
                      }}
                    >
                      <Trash2 size={17} />
                    </button>
                  </article>
                )) : (
                  <div className="library-empty">
                    <Search size={30} />
                    <h2>Your ideas will live here.</h2>
                    <p>Start a conversation or attach a text file or screenshot to get going.</p>
                    <button className="new-chat" onClick={newChat}><Plus size={16} /> Start a conversation</button>
                  </div>
                )}
              </div>
            )}
          </main>
        )}
        <footer className="workspace-footer">
          <span>One place. More possibilities.</span>
          <Link to="/privacy-policy" onClick={() => { if (modal && onClose) onClose(); }}>Privacy</Link>
        </footer>
      </div>
    </div>
  );
}
