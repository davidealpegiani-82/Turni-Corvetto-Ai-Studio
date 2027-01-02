import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { PinGate } from './components/PinGate';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <PinGate>
      <App />
    </PinGate>
  </AppErrorBoundary>
);

// Force refresh service worker on each load
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.getRegistrations().then(regs => {
      regs.forEach(r => r.update());
    });
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}
