import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface SpeechBubbleProps {
  message: { id: number; text: string; accent?: string } | null;
}

export const SpeechBubble: React.FC<SpeechBubbleProps> = ({ message }) => {
  const [displayed, setDisplayed] = useState('');

  useEffect(() => {
    if (!message) {
      setDisplayed('');
      return;
    }
    setDisplayed('');
    let idx = 0;
    const text = message.text;
    const timer = window.setInterval(() => {
      idx++;
      setDisplayed(text.slice(0, idx));
      if (idx >= text.length) {
        window.clearInterval(timer);
      }
    }, 19);
    return () => window.clearInterval(timer);
  }, [message]);

  const accent = message?.accent || '#A3FF12';

  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute left-1/2 top-[53.5%] z-30 flex w-max max-w-[84vw] -translate-x-1/2 justify-center md:top-[73.5%] md:max-w-[340px]"
    >
      <AnimatePresence mode="wait">
        {message && (
          <motion.div
            key={message.id}
            initial={{ opacity: 0, y: -10, scale: 0.84 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            className="relative flex flex-col items-center"
            style={{
              filter: `drop-shadow(0 14px 28px rgba(0, 0, 0, 0.72)) drop-shadow(0 0 18px ${accent}33)`,
            }}
          >
            {/* Unmistakable curved SVG speech-bubble tail pointing straight UP to Lusca's mouth */}
            <svg
              width="28"
              height="14"
              viewBox="0 0 28 14"
              fill="none"
              aria-hidden="true"
              className="-mb-[1px] shrink-0"
            >
              <path
                d="M14 0C13.2 6.8 8.2 12.2 0 14H28C21.2 12.4 16.5 7.4 14 0Z"
                fill="#F4F7FA"
              />
            </svg>

            {/* Crisp High-Contrast Editorial White Speech Bubble */}
            <div className="relative rounded-[22px] bg-[#F4F7FA] px-4 py-2.5 text-[#0C0C0C] sm:px-5 sm:py-3">
              <p className="text-center text-xs font-medium leading-snug tracking-tight text-[#0C0C0C] sm:text-sm">
                {displayed}
                {displayed.length < message.text.length && (
                  <span
                    className="ml-0.5 inline-block h-3.5 w-[2px] animate-pulse rounded-full align-middle"
                    style={{ backgroundColor: '#0C0C0C' }}
                  />
                )}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
