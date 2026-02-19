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

  const navItems = ['Extract', 'Merge', 'Compress', 'Convert', 'Annotate'];

  const suggestions = [
    {
      id: 1,
      title: "PDF Extractor Pro",
      description: "Extract text, images, and tables with AI precision",
      category: "Extraction",
      icon: "🔍",
    },
    {
      id: 2,
      title: "PDF Merge Master",
      description: "Combine multiple PDFs with custom page ordering",
      category: "Merging",
      icon: "🔗",
    },
    {
      id: 3,
      title: "PDF Compressor",
      description: "Reduce file size by up to 80% with quality preservation",
      category: "Compression",
      icon: "📦",
    }
  ];

  useEffect(() => {
    if (isSearching) return;

    const handleScroll = () => {
      const scrollPosition = window.scrollY;
      const windowHeight = window.innerHeight;
      
      setIsScrolled(scrollPosition > 150);
      setShowSuggestions(scrollPosition > windowHeight * 1.5);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isSearching]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    
    setIsSearching(true);
    setMessages([{
      id: Date.now(),
      text: searchQuery,
      sender: 'user',
      timestamp: new Date()
    }]);
  };

  const handleSuggestionClick = (suggestion) => {
    setIsSearching(true);
    setMessages([{
      id: Date.now(),
      text: `I'm interested in ${suggestion.title}`,
      sender: 'user',
      timestamp: new Date()
    }]);
  };

  const handleSendMessage = (messageText) => {
    setMessages(prev => [...prev, {
      id: Date.now(),
      text: messageText,
      sender: 'user',
      timestamp: new Date()
    }]);
  };

  const handleBack = () => {
    setIsSearching(false);
    setSearchQuery('');
    setMessages([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="App">
      {/* Solid background that's always visible */}
      <div className="background-solid" />
      
      {/* Threads effect */}
      <div className="threads-wrapper">
        <Threads 
          color={[0.45, 0.5, 0.65]}
          amplitude={0.8}
          distance={0.3}
          enableMouseInteraction={false}
        />
      </div>
      
      <nav className="navbar">
        <div className="nav-left">
          <div className="logo">
            <span className="logo-icon">📄</span>
            <span className="logo-text">PDFWorks</span>
          </div>
          <div className="nav-links">
            {navItems.map(item => (
              <a key={item} href="#" className="nav-link">{item}</a>
            ))}
          </div>
        </div>
        
        <div className="nav-right">
          <button className="icon-button">🌙</button>
          <button className="icon-button">⚙️</button>
          {isSearching && (
            <button className="icon-button" onClick={handleBack}>←</button>
          )}
        </div>
      </nav>

      {!isSearching ? (
        <div className="content-wrapper">
          <section className="hero-section">
            <h1 className="hero-title">
              PDF Tools,<br />Simplified.
            </h1>
            <p className="hero-subtitle">
              Extract, merge, compress, and annotate your PDFs instantly.
            </p>
          </section>

          <div className={`initial-search ${isScrolled ? 'hiding' : ''}`}>
            <form className="search-container" onSubmit={handleSearch}>
              <div className="search-wrapper">
                <span className="search-icon">🔍</span>
                <input
                  type="text"
                  className="search-input"
                  placeholder="Search PDF tools, features, or help..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button 
                  type="submit" 
                  className="search-button"
                  disabled={!searchQuery.trim()}
                >
                  Search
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
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button 
                  type="submit" 
                  className="search-button small"
                  disabled={!searchQuery.trim()}
                >
                  Go
                </button>
              </div>
            </form>
          </div>

          <div className="scroll-gap">
            <div className="scroll-indicator">
              <span className="scroll-arrow">↓</span>
              <p>Scroll for more tools</p>
              <span className="scroll-arrow">↓</span>
            </div>
          </div>

          <section className={`suggestions-section ${showSuggestions ? 'visible' : ''}`}>
            <h2 className="section-title">Popular PDF Tools</h2>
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