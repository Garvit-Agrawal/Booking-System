import { useEffect, useState } from 'react';

export function useCountdown(expiresAt, active) {
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    if (!active || !expiresAt) {
      setRemainingMs(0);
      return;
    }

    const update = () => {
      const diff = new Date(expiresAt).getTime() - Date.now();
      setRemainingMs(Math.max(0, diff));
    };

    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [expiresAt, active]);

  const totalSec = Math.floor(remainingMs / 1000);
  const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');

  return {
    remainingMs,
    formatted: remainingMs > 0 ? `${mins}:${secs}` : '00:00',
  };
}
