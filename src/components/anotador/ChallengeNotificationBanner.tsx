'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { getCurrentPlayerProfile } from '@/lib/storage';
import { SoundEngine } from '@/lib/sound-effects';
import { Target, Check, X } from 'lucide-react';
import type { DirectChallengeRecord } from '@/app/api/desafios/route';

export const ChallengeNotificationBanner: React.FC = () => {
  const router = useRouter();
  const [incomingChallenge, setIncomingChallenge] = useState<DirectChallengeRecord | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  const checkChallenges = useCallback(async () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return;
    }
    const profile = getCurrentPlayerProfile(null);
    if (!profile || (!profile.id && !profile.nickname)) return;

    try {
      const qs = new URLSearchParams({
        targetId: profile.id || '',
        nickname: profile.nickname || '',
        name: profile.fullName || '',
      });
      const res = await fetch(`/api/desafios?${qs.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && Array.isArray(data.challenges) && data.challenges.length > 0) {
        const latest: DirectChallengeRecord = data.challenges[0];
        setIncomingChallenge(latest);

        if (!notifiedIdsRef.current.has(latest.id)) {
          notifiedIdsRef.current.add(latest.id);
          try {
            SoundEngine.playGameShot();
          } catch {}

          // Notificación nativa del navegador / sistema operativo si tiene permiso
          if (
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            try {
              const modeLabel =
                latest.gameType === 'CRICKET' ? 'Cricket' : `${latest.startingScore} Doble Out`;
              new Notification(`¡${latest.challengerName} te desafió a jugar!`, {
                body: `${modeLabel} • Mejor de ${latest.bestOfLegs} legs (Sala ${latest.roomCode})`,
                icon: '/logos/logo-mdq.png',
              });
            } catch {}
          }
        }
      } else {
        setIncomingChallenge(null);
      }
    } catch {
      // Silenciar fallos de red puntuales
    }
  }, []);

  useEffect(() => {
    checkChallenges();
    const timer = setInterval(checkChallenges, 12000);
    const handleVis = () => {
      if (document.visibilityState === 'visible') checkChallenges();
    };
    const handleProfile = () => checkChallenges();

    document.addEventListener('visibilitychange', handleVis);
    window.addEventListener('lpld_profile_updated', handleProfile);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVis);
      window.removeEventListener('lpld_profile_updated', handleProfile);
    };
  }, [checkChallenges]);

  if (!incomingChallenge) return null;

  const handleRespond = async (decision: 'ACCEPTED' | 'DECLINED') => {
    setIsProcessing(true);
    try {
      await fetch('/api/desafios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RESPOND',
          challengeId: incomingChallenge.id,
          status: decision,
        }),
      });
    } catch {}

    const code = incomingChallenge.roomCode;
    setIncomingChallenge(null);
    setIsProcessing(false);

    if (decision === 'ACCEPTED') {
      router.push(`/anotador?sala=${encodeURIComponent(code)}&autoJoin=1`);
    }
  };

  const gameLabel =
    incomingChallenge.gameType === 'CRICKET'
      ? 'Cricket Oficial'
      : `${incomingChallenge.startingScore} Doble Out`;

  return (
    <div
      role="alert"
      className="fixed top-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm bg-[#0f1422] border border-[#00e676]/60 rounded-xl p-4 shadow-2xl space-y-3 animate-in slide-in-from-top-2 duration-200"
    >
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-[#00e676]/15 text-[#00e676] flex-shrink-0 mt-0.5">
          <Target className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#00e676] uppercase tracking-wider">
            Desafío directo en vivo
          </p>
          <h4 className="text-sm font-bold text-white mt-0.5 leading-snug">
            {incomingChallenge.challengerName}{' '}
            {incomingChallenge.challengerNickname
              ? `(@${incomingChallenge.challengerNickname})`
              : ''}{' '}
            te desafía a una partida
          </h4>
          <p className="text-xs text-slate-400 mt-1">
            {gameLabel} • Mejor de {incomingChallenge.bestOfLegs} legs • Sala{' '}
            <span className="font-mono text-slate-200">{incomingChallenge.roomCode}</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          disabled={isProcessing}
          onClick={() => handleRespond('DECLINED')}
          className="h-9 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
          <span>Rechazar</span>
        </button>
        <button
          type="button"
          disabled={isProcessing}
          onClick={() => handleRespond('ACCEPTED')}
          className="h-9 rounded-lg bg-[#00e676] hover:bg-[#00c864] text-[#07090e] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
        >
          <Check className="w-4 h-4 stroke-[2.5]" />
          <span>Aceptar y jugar</span>
        </button>
      </div>
    </div>
  );
};
