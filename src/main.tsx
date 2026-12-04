import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { apiQueryClient } from './api/queryClient';
import './shell.css';
import './tft.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={apiQueryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
);
