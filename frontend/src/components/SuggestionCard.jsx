// src/components/SuggestionCard.jsx
import React from 'react';
import './SuggestionCard.css';

const SuggestionCard = ({ title, description, category, icon, onClick }) => {
  return (
    <div className="suggestion-card" onClick={onClick}>
      <div className="card-header">
        <span className="card-icon">{icon}</span>
        <span className="card-category">{category}</span>
      </div>
      <h3 className="card-title">{title}</h3>
      <p className="card-description">{description}</p>
      <div className="card-footer">
        <span className="card-action">Try now →</span>
      </div>
    </div>
  );
};

export default SuggestionCard;