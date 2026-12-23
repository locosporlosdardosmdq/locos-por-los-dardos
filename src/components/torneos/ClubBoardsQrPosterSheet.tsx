'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ClubBoardState } from '@/lib/club-boards';
import { CalmCheckboxRow } from '@/components/ui/CalmSelect';
import { Check, Copy, ExternalLink, Printer } from 'lucide-react';

interface ClubBoardsQrPosterSheetProps {
  tournamentId: string;
  associationSlug?: string;
  venueName?: string;
  boardStates: ClubBoardState[];
}

export const ClubBoardsQrPosterSheet: React.FC<ClubBoardsQrPosterSheetProps> = ({
  tournamentId,
  associationSlug,
  venueName,
  boardStates,
}) => {
  const [copiedBoard, setCopiedBoard] = useState<number | null>(null);
  // Por defecto generamos el QR PERMANENTE DE PARED (/diana/1..N) para plastificar una sola vez
  const [lockToSingleTournament, setLockToSingleTournament] = useState(false);

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://locosporlosdardos.com.ar';

  const cleanSlug = (associationSlug || 'darderos-mdq').trim().toLowerCase();
  const isCustomAssociation = cleanSlug && cleanSlug !== 'darderos-mdq';

  const getRelativeBoardPath = (boardNum: number) => {
    if (lockToSingleTournament) {
      return `/torneos/${encodeURIComponent(tournamentId)}/diana/${boardNum}`;
    }
    if (isCustomAssociation) {
      return `/a/${encodeURIComponent(cleanSlug)}/diana/${boardNum}`;
    }
    return `/diana/${boardNum}`;
  };

  const getBoardUrl = (boardNum: number) =>
    `${origin}${getRelativeBoardPath(boardNum)}`;

  const handleCopy = (boardNum: number) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(getBoardUrl(boardNum));
      setCopiedBoard(boardNum);
      setTimeout(() => setCopiedBoard(null), 1800);
    }
  };

  return (
    <div className="pt-3 border-t border-slate-800 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-xs font-bold text-white">
            Carteles QR Fijos de Pared para Plastificar ({venueName || 'Sede del Club'})
          </h4>
          <p className="text-[11px] text-slate-400">
            Imprime y pega cada QR junto a su diana (Diana 1, Diana 2...). Sirven permanentemente para cualquier torneo o fecha de liga activa en el club.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (typeof window === 'undefined') return;
            const qs = new URLSearchParams({
              n: String(Math.min(4, Math.max(1, boardStates.length))),
              slug: cleanSlug,
              venue: venueName || 'Locos por los Dardos',
            });
            if (lockToSingleTournament) qs.set('tid', tournamentId);
            window.open(`/diana/carteles?${qs.toString()}`, '_blank');
          }}
          className="px-3 py-1.5 rounded-lg bg-[#00e676] hover:bg-[#00c853] text-xs font-black text-[#07090e] flex items-center gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Imprimir carteles QR (A4)</span>
        </button>
      </div>

      <CalmCheckboxRow
        checked={lockToSingleTournament}
        onChange={setLockToSingleTournament}
        label="Generar QRs exclusivos de este torneo único (en lugar del QR permanente de pared /diana/1..N)"
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print:grid-cols-2">
        {boardStates.map((b) => {
          const relPath = getRelativeBoardPath(b.boardNumber);
          const boardUrl = `${origin}${relPath}`;
          const qrImg = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=8&data=${encodeURIComponent(
            boardUrl
          )}`;
          return (
            <div
              key={b.boardNumber}
              className="bg-[#0f1422] border border-slate-800 rounded-xl p-3.5 flex flex-col items-center text-center gap-2 print:border-black print:bg-white print:text-black"
            >
              <span className="text-sm font-black tracking-wider text-[#00e676] print:text-black">
                DIANA {b.boardNumber}
              </span>
              <span className="text-[10px] font-semibold text-slate-400 print:text-slate-700">
                {venueName || 'Locos por los Dardos'}
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrImg}
                alt={`QR Diana ${b.boardNumber}`}
                width={136}
                height={136}
                className="rounded-lg bg-white p-1"
              />
              <span className="text-[10px] font-mono text-slate-400 break-all line-clamp-1 print:text-black">
                {relPath}
              </span>
              <div className="flex items-center gap-2.5 pt-0.5 print:hidden">
                <button
                  type="button"
                  onClick={() => handleCopy(b.boardNumber)}
                  className="text-[11px] text-slate-300 hover:text-white flex items-center gap-1"
                >
                  {copiedBoard === b.boardNumber ? (
                    <>
                      <Check className="w-3 h-3 text-[#00e676]" />
                      <span className="text-[#00e676]">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
                <Link
                  href={relPath}
                  target="_blank"
                  className="text-[11px] text-[#00e676] hover:underline flex items-center gap-1"
                >
                  <span>Abrir</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
