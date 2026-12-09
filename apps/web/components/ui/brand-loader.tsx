'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';

export function BrandLoader() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Only display subtle entrance on homepage once per session — never delay shared tours, checkout, or SOS links
    if (pathname !== '/') {
      setVisible(false);
      return;
    }
    try {
      if (sessionStorage.getItem('dep_intro_seen')) {
        setVisible(false);
        return;
      }
    } catch {
      return;
    }

    setVisible(true);
    const timer = setTimeout(() => {
      setVisible(false);
      try {
        sessionStorage.setItem('dep_intro_seen', '1');
      } catch {}
    }, 750);

    return () => clearTimeout(timer);
  }, [pathname]);

  const dismiss = () => {
    setVisible(false);
    try {
      sessionStorage.setItem('dep_intro_seen', '1');
    } catch {}
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="dep-brand-loader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          onClick={dismiss}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-b from-[#06150E] via-[#0A2418] to-[#123C2D] px-6 select-none overflow-hidden cursor-pointer"
          aria-label="Welcome to Daastaan-e-Pakistan"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex flex-col items-center text-center space-y-4 max-w-lg"
          >
            <img
              src="/images/logos/Daastaan-e-Pakistan_Horizontal-Logo.png"
              alt="Daastaan-e-Pakistan"
              className="h-14 sm:h-18 w-auto object-contain brightness-0 invert drop-shadow-[0_6px_24px_rgba(185,149,80,0.4)]"
            />
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#E5C585] font-semibold">
              Discover Pakistan. Live Its Stories.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
