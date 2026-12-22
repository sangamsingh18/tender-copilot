import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { isAndroid, Native } from './native.js';

export default function NativeNavigation() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!isAndroid) return undefined;
    const back = () => {
      if (document.querySelector('[role="dialog"]')) {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      } else if ((window.history.state?.idx || 0) > 0) {
        navigate(-1);
      } else {
        Native.minimize();
      }
    };
    window.addEventListener('android-back', back);
    return () => window.removeEventListener('android-back', back);
  }, [navigate]);
  return null;
}
