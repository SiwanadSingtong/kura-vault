'use client';

import dynamic from 'next/dynamic';
import React, { useEffect } from 'react';

const KuraApp = dynamic(() => import('../App'), {
  ssr: false,
  loading: () => (
    <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--bg-canvas)] text-xs text-[var(--text-muted)]">
      กำลังเปิดคลังข้อมูล KURA...
    </div>
  ),
});

export const KuraClientRoot: React.FC = () => {
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  return <KuraApp />;
};
