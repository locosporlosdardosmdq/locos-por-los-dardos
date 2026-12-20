'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ClubBoardState } from '@/lib/club-boards';
import { Check, Copy, ExternalLink, Printer } from 'lucide-react';

interface ClubBoardsQrPosterSheetProps {
  tournamentId: string;
  venueName?: string;
  boardStates: ClubBoardState[];
}

export const ClubBoardsQrPosterSheet: React.FC<ClubBoardsQrPosterSheetProps> = ({
  tournamentId,
  venueName,
  boardStates,
}) => {
  const [copiedBoard, setCopiedBoard] = useState<number | null>(null);
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://locosporlosdardos.com.ar';

  const getBoardUrl = (boardNum: number) =>
    `${origin}/torneos/${encodeURIComponent(tournamentId)}/diana/${boardNum}`;

  const handleCopy = (boardNum: number) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(getBoardUrl(boardNum));
      setCopiedBoard(boardNum);
      setTimeout(() => setCopiedBoard(null), 1800);
    }
  };

  return (
    <div className="pt-3 border-t border-slate-800 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-white">
            Carteles QR Fijos por Tablero ({venueName || 'Club'})
          </h4>
          <p className="text-[11px] text-slate-400">
            Pega cada código junto a su diana: al escanearlo o abrirlo en la tablet carga el cruce activo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined') window.print();
          }}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white flex items-center gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Imprimir hoja de QRs</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {boardStates.map((b) => {
          const boardUrl = getBoardUrl(b.boardNumber);
          const qrImg = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=8&data=${encodeURIComponent(
            boardUrl
          )}`;
          return (
            <div
              key={b.boardNumber}
              className="bg-[#0f1422] border border-slate-800 rounded-xl p-3 flex flex-col items-center text-center gap-2"
            >
              <span className="text-xs font-black tracking-wider text-[#00e676]">
                DIANA {b.boardNumber}
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrImg}
                alt={`QR Diana ${b.boardNumber}`}
                width={120}
                height={120}
                className="rounded-lg bg-white p-1"
              />
              <span className="text-[10px] text-slate-400 break-all line-clamp-1">
                /torneos/{tournamentId}/diana/{b.boardNumber}
              </span>
              <div className="flex items-center gap-2.5 pt-0.5">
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
                  href={`/torneos/${encodeURIComponent(tournamentId)}/diana/${b.boardNumber}`}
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
