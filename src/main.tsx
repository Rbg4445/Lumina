import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './styles/variables.css';
import './styles/titlebar.css';
import './styles/layout.css';
import './styles/login.css';
import './styles/chat.css';
import './styles/voice.css';
import './styles/members.css';
import './styles/settings.css';
import './styles/moderation.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
