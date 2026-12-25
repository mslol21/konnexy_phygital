'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface InviteNarrationState {
  muted: boolean;
  toggleMute: () => void;
  speak: (text: string) => void;
  stop: () => void;
  words: string[];
  activeWordIndex: number;
  isSpeaking: boolean;
}

/**
 * Hook de narração em pt-BR com speechSynthesis e legenda palavra a palavra estilo Reel.
 * Funciona mesmo com o som desligado (mantendo a legenda sincronizada).
 */
export function useInviteNarration(): InviteNarrationState {
  const [muted, setMuted] = useState(false);
  const [words, setWords] = useState<string[]>([]);
  const [activeWordIndex, setActiveWordIndex] = useState(-1);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const mutedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const activeTextRef = useRef<string>('');

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    clearTimer();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignora erro de navegador sem suporte completo
      }
    }
    setIsSpeaking(false);
  }, [clearTimer]);

  const startCaptionProgress = useCallback(
    (tokenWords: string[], msPerWord = 330) => {
      clearTimer();
      if (tokenWords.length === 0) return;

      let idx = 0;
      setActiveWordIndex(0);

      timerRef.current = window.setInterval(() => {
        idx += 1;
        if (idx >= tokenWords.length) {
          clearTimer();
          setIsSpeaking(false);
          return;
        }
        setActiveWordIndex((prev) => Math.max(prev, idx));
      }, msPerWord);
    },
    [clearTimer]
  );

  const speak = useCallback(
    (text: string) => {
      const clean = text.replace(/\s+/g, ' ').trim();
      if (!clean) return;

      activeTextRef.current = clean;
      const tokenWords = clean.split(' ');
      setWords(tokenWords);
      setIsSpeaking(true);
      clearTimer();

      if (typeof window === 'undefined' || !('speechSynthesis' in window) || mutedRef.current) {
        startCaptionProgress(tokenWords, 310);
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.lang = 'pt-BR';
        utterance.rate = 1.07;
        utterance.pitch = 1.04;

        const voices = window.speechSynthesis.getVoices();
        const ptVoice =
          voices.find((v) => v.lang.toLowerCase() === 'pt-br') ||
          voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
        if (ptVoice) {
          utterance.voice = ptVoice;
        }

        // Calcula offsets de caracteres para onboundary sincronizar a palavra exata
        const wordStarts: number[] = [];
        let cursor = 0;
        for (const w of tokenWords) {
          const foundAt = clean.indexOf(w, cursor);
          wordStarts.push(foundAt >= 0 ? foundAt : cursor);
          cursor = (foundAt >= 0 ? foundAt : cursor) + w.length;
        }

        let boundaryTriggered = false;
        utterance.onboundary = (event) => {
          if (typeof event.charIndex !== 'number') return;
          boundaryTriggered = true;
          let matched = 0;
          for (let i = 0; i < wordStarts.length; i += 1) {
            if (wordStarts[i]! <= event.charIndex) {
              matched = i;
            } else {
              break;
            }
          }
          setActiveWordIndex(matched);
        };

        utterance.onend = () => {
          clearTimer();
          setActiveWordIndex(tokenWords.length - 1);
          setIsSpeaking(false);
        };

        utterance.onerror = () => {
          if (!boundaryTriggered) {
            startCaptionProgress(tokenWords, 310);
          } else {
            clearTimer();
            setIsSpeaking(false);
          }
        };

        // Fallback em paralelo caso o navegador mobile não dispare onboundary
        startCaptionProgress(tokenWords, 340);
        window.speechSynthesis.speak(utterance);
      } catch {
        startCaptionProgress(tokenWords, 310);
      }
    },
    [clearTimer, startCaptionProgress]
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      mutedRef.current = next;
      if (next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // noop
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      clearTimer();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // noop
        }
      }
    };
  }, [clearTimer]);

  return {
    muted,
    toggleMute,
    speak,
    stop,
    words,
    activeWordIndex,
    isSpeaking
  };
}
