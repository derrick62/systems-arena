/**
 * index.js - Application Entry Point
 * -----------------------------------
 * Renders the root App component into the DOM.
 * This is the starting point of the React application.
 * 
 * @module index
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ThemeProvider } from './context/ThemeContext';

/**
 * Mount the React application to the DOM
 * Uses React 18's createRoot API for concurrent features
 */
const root = ReactDOM.createRoot(document.getElementById('root'));

root.render(
  React.createElement(React.StrictMode, null,
    React.createElement(ThemeProvider, null, React.createElement(App)))
);
