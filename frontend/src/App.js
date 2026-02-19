// src/App.js
import React, { useState, useEffect } from 'react';
import Threads from './components/Threads';
import SuggestionCard from './components/SuggestionCard';
import ChatInterface from './components/ChatInterface';
import './App.css';

function App() {
  const [searchQuery, setSearchQuery] = useState('');
  const [isScrolled, setIsScrolled] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [messages, setMessages] = useState([]);

  const navItems = ['Guidelines', 'Contacts', 'Phases', 'About'];

  const suggestions = [
    {
      id: 1,
      title: 'Human Research & Ethics',
      description: 'Interviews, surveys, consent forms, HREC approval — what you need and when',
      category: 'Ethics',
      icon: '�',
    },
    {
      id: 2,
      title: 'Data Management',
      description: 'GDPR, data classification, storage, DMP, and 4TU repository',
      category: 'Data',
      icon: '�️',
    },
    {
      id: 3,
      title: 'External Collaboration',
      description: 'NDAs, IP agreements, industry partners, and funding proposals',
      category: 'Contracts',
      icon: '🤝',
    },
  ];

  useEffect(() => {
    if (isSearching) return;
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 150);
      setShowSuggestions(window.scrollY > window.innerHeight * 1.5);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isSearching]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setMessages([{ id: Date.now(), text: searchQuery, sender: 'user', timestamp: new Date() }]);
  };

  const handleSuggestionClick = (suggestion) => {
    setIsSearching(true);
    setMessages([{ id: Date.now(), text: `Tell me about: ${suggestion.title}`, sender: 'user', timestamp: new Date() }]);
  };

  const handleSendMessage = (messageText) => {
    setMessages(prev => [...prev, { id: Date.now(), text: messageText, sender: 'user', timestamp: new Date() }]);
  };

  const handleBack = () => {
    setIsSearching(false);
    setSearchQuery('');
    setMessages([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="App">
      <div className="background-solid" />
      <div className="threads-wrapper">
        <Threads color={[0.3, 0.5, 0.8]} amplitude={0.8} distance={0.3} enableMouseInteraction={false} />
      </div>

      <nav className="navbar">
        <div className="nav-left">
          <div className="logo">
            <span className="logo-icon">�</span>
            <span className="logo-text">PRDW<span style={{ color: '#4a90e2' }}>+</span></span>
          </div>
          <div className="nav-links">
            {navItems.map(item => (
              // eslint-disable-next-line jsx-a11y/anchor-is-valid
              <a key={item} href="#" className="nav-link">{item}</a>
            ))}
          </div>
        </div>
        <div className="nav-right">
          {isSearching && (
            <button className="icon-button" onClick={handleBack} title="Back to home">← Back</button>
          )}
        </div>
      </nav>

      {!isSearching ? (
        <div className="content-wrapper">
          <section className="hero-section">
            <h1 className="hero-title">
              Research Guidelines,<br />Simplified.
            </h1>
            <p className="hero-subtitle">
              Ask any question about TU Delft's PRDW+ guidelines — get instant answers with the exact sections, timelines, and contacts you need.
            </p>
          </section>

          <div className={`initial-search ${isScrolled ? 'hiding' : ''}`}>
            <form className="search-container" onSubmit={handleSearch}>
              <div className="search-wrapper">
                <span className="search-icon">🔍</span>
                <input
                  type="text"
                  className="search-input"
                  placeholder="e.g. I'm doing interviews for my MSc thesis…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button type="submit" className="search-button" disabled={!searchQuery.trim()}>
                  Ask
                </button>
              </div>
            </form>
          </div>

          <div className={`floating-search ${isScrolled ? 'visible' : ''}`}>
            <form className="search-container" onSubmit={handleSearch}>
              <div className="search-wrapper small">
                <span className="search-icon">🔍</span>
                <input
                  type="text"
                  className="search-input"
                  placeholder="Ask about PRDW+…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button type="submit" className="search-button small" disabled={!searchQuery.trim()}>Ask</button>
              </div>
            </form>
          </div>

          <div className="scroll-gap">
            <div className="scroll-indicator">
              <span className="scroll-arrow">↓</span>
              <p>Common topics</p>
              <span className="scroll-arrow">↓</span>
            </div>
          </div>

          <section className={`suggestions-section ${showSuggestions ? 'visible' : ''}`}>
            <h2 className="section-title">Common Research Questions</h2>
            <div className="suggestions-grid">
              {suggestions.map(suggestion => (
                <SuggestionCard
                  key={suggestion.id}
                  title={suggestion.title}
                  description={suggestion.description}
                  category={suggestion.category}
                  icon={suggestion.icon}
                  onClick={() => handleSuggestionClick(suggestion)}
                />
              ))}
            </div>
          </section>
        </div>
      ) : (
        <main className="chat-page">
          <ChatInterface
            messages={messages}
            onSendMessage={handleSendMessage}
            searchQuery={searchQuery}
          />
        </main>
      )}
    </div>
  );
}

export default App;