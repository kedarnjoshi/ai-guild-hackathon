// src/components/ChatInterface.jsx
import React, { useState, useRef, useEffect } from 'react';
import './ChatInterface.css';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3001';

const ChatInterface = ({ messages: initialMessages, onSendMessage, searchQuery }) => {
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const historyRef = useRef([]); // track {role, content} for Ollama

  // On mount: fire the first message from the parent if any
  useEffect(() => {
    const first = initialMessages?.[0];
    if (first) {
      sendMessage(first.text);
    }
    inputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const addMessage = (msg) => setMessages(prev => [...prev, { id: Date.now() + Math.random(), ...msg }]);

  const sendMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    addMessage({ text: trimmed, sender: 'user', timestamp: new Date() });
    historyRef.current.push({ role: 'user', content: trimmed });
    setIsLoading(true);

    try {
      const res = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, history: historyRef.current.slice(-6) }),
      });

      const data = await res.json();

      if (!res.ok) {
        addMessage({ text: `Error: ${data.error || 'Something went wrong'}`, sender: 'assistant', timestamp: new Date(), isError: true });
        return;
      }

      historyRef.current.push({ role: 'assistant', content: data.answer });

      addMessage({
        text: data.answer,
        sender: 'assistant',
        timestamp: new Date(),
        relevantItems: data.relevant_items || [],
        pdfUrl: data.pdf_url,
        matchMethod: data.match_method,
      });
    } catch (err) {
      addMessage({ text: `Could not reach the server (${err.message}). Is it running on port 3001?`, sender: 'assistant', timestamp: new Date(), isError: true });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inputMessage.trim() && !isLoading) {
      onSendMessage?.(inputMessage);
      sendMessage(inputMessage);
      setInputMessage('');
    }
  };

  const formatTime = (date) =>
    new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="chat-interface">
      <div className="chat-messages">
        {messages.map((message) => (
          <div key={message.id} className={`message-wrapper ${message.sender}`}>
            <div className="message-avatar">
              {message.sender === 'user' ? '👤' : '🤖'}
            </div>
            <div className="message-content">
              <div className={`message-bubble${message.isError ? ' error' : ''}`}>
                <p style={{ whiteSpace: 'pre-wrap' }}>{message.text}</p>

                {/* Relevant PRDW+ items */}
                {message.relevantItems?.length > 0 && (
                  <div className="relevant-items">
                    <p className="items-label">📚 Relevant guideline sections:</p>
                    {message.relevantItems.map((item) => (
                      <div key={item.id} className="item-chip">
                        <span className="item-name">{item.name}</span>
                        {item.timeline && <span className="item-timeline">⏱ {item.timeline}</span>}
                        {item.pdf_page && message.pdfUrl && (
                          <a
                            className="item-page"
                            href={`${message.pdfUrl}#page=${item.pdf_page}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            p.{item.pdf_page} ↗
                          </a>
                        )}
                        {item.contacts?.length > 0 && (
                          <span className="item-contacts">📧 {item.contacts.join(', ')}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <span className="message-time">{formatTime(message.timestamp)}</span>
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="message-wrapper assistant">
            <div className="message-avatar">🤖</div>
            <div className="message-content">
              <div className="message-bubble loading">
                <span className="dot" /><span className="dot" /><span className="dot" />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <form className="chat-input-form" onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          className="chat-input"
          placeholder="Ask about your research (e.g. I'm doing interviews for my MSc thesis)…"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          disabled={isLoading}
        />
        <button
          type="submit"
          className="chat-send-button"
          disabled={!inputMessage.trim() || isLoading}
        >
          {isLoading ? '…' : 'Send'}
        </button>
      </form>
    </div>
  );
};

export default ChatInterface;