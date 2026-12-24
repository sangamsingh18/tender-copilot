import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from './store/store.js';
import AuthProvider from './features/auth/AuthProvider.jsx';
import { ToastProvider } from './components/ui/Toast.jsx';
import ThemeProvider from './theme/ThemeProvider.jsx';
import App, { prepareInitialRoute } from './App.jsx';
import './index.css';
import './mobile/mobile.css';
import { isAndroid } from './mobile/native.js';
import { initializeSession } from './services/auth-session.js';

if (isAndroid) document.documentElement.classList.add('android-app');
async function start() {
  await Promise.all([initializeSession(), prepareInitialRoute()]);
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <Provider store={store}>
        <ThemeProvider>
          <AuthProvider>
            <ToastProvider>
              <App />
            </ToastProvider>
          </AuthProvider>
        </ThemeProvider>
      </Provider>
    </React.StrictMode>
  );
}

void start();
