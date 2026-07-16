/**
 * Card.jsx - Reusable Card Component
 * -----------------------------------
 * A container component with consistent styling used throughout
 * the application to display grouped content.
 * 
 * @module components/Card
 */

import React from 'react';
import './Card.css';

/**
 * Card Component
 * --------------
 * Renders a styled card container for content grouping.
 * 
 * @param {Object} props
 * @param {React.ReactNode} props.children - Card content
 * @param {string} [props.className] - Additional CSS classes
 * @param {string} [props.title] - Optional card title
 * @returns {JSX.Element} Card component
 */
const Card = ({ children, className = '', title }) => {
  return (
    <div className={`card ${className}`}>
      {/* Render title if provided */}
      {title && <h3 className="card-title">{title}</h3>}
      {children}
    </div>
  );
};

export default Card;