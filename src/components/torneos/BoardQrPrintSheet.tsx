'use client';

import React, { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Printer } from 'lucide-react';

/**
 * Hoja A4 imprimible con los QR de las dianas (hasta 4 por hoja, grilla 2x2).
 * Query: n (cantidad), slug (asociación), tid (si se quiere QR exclusivo de un torneo), venue.
 */
export const BoardQrPrintSheet: React.FC = () => {
  const sp = useSearchParams();
  const n = Math.min(4, Math.max(1, parseInt(sp.get('n') || '4', 10) || 4));
  const slug = (sp.get('slug') || 'darderos-mdq').trim().toLowerCase();
  const tid = sp.get('tid') || '';
  const venue = sp.get('venue') || 'Locos por los Dardos';
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://locosporlosdardos.com.ar';

  const pathFor = (num: number) => {
    if (tid) return `/torneos/${encodeURIComponent(tid)}/diana/${num}`;
    if (slug && slug !== 'darderos-mdq') return `/a/${encodeURIComponent(slug)}/diana/${num}`;
    return `/diana/${num}`;
  };

  useEffect(() => {
    const t = setTimeout(() => window.print(), 1200);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="qr-a4-root">
      <style>{`
        @page { size: A4 portrait; margin: 0; }
        .qr-a4-root { background: #fff; color: #000; min-height: 100vh; }
        .qr-a4-toolbar { position: fixed; top: 12px; right: 12px; z-index: 10000; }
        .qr-a4-sheet { width: 210mm; height: 297mm; margin: 0 auto; padding: 8mm; box-sizing: border-box;
          display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 6mm; background: #fff; }
        .qr-a4-card { border: 0.5mm dashed #444; border-radius: 4mm; display: flex; flex-direction: column;
          align-items: center; justify-content: center; text-align: center; padding: 4mm; }
        .qr-a4-card h2 { font-size: 30pt; font-weight: 900; margin: 0 0 2mm; letter-spacing: 1px; }
        .qr-a4-card p { font-size: 10pt; margin: 0 0 4mm; color: #333; }
        .qr-a4-card img { width: 78mm; height: 78mm; }
        .qr-a4-card code { font-size: 9pt; margin-top: 3mm; color: #333; }
        .qr-a4-card small { font-size: 8pt; margin-top: 1mm; color: #555; }
        @media print {
          body * { visibility: hidden !important; }
          .qr-a4-root, .qr-a4-root * { visibility: visible !important; }
          .qr-a4-root { position: absolute; left: 0; top: 0; width: 210mm; }
          .qr-a4-toolbar { display: none !important; }
          html, body { height: 297mm !important; overflow: hidden !important; background: #fff !important; }
        }
        @media screen { .qr-a4-sheet { box-shadow: 0 0 12px rgba(0,0,0,.4); margin: 16px auto; } .qr-a4-root { background: #333; } }
      `}</style>
      <div className="qr-a4-toolbar">
        <button
          type="button"
          onClick={() => window.print()}
          className="px-3 py-2 rounded-lg bg-[#00e676] text-[#07090e] text-xs font-black flex items-center gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" />
          Imprimir (A4)
        </button>
      </div>
      <div className="qr-a4-sheet">
        {Array.from({ length: n }, (_, i) => i + 1).map((num) => {
          const rel = pathFor(num);
          const url = `${origin}${rel}`;
          return (
            <div key={num} className="qr-a4-card">
              <h2>DIANA {num}</h2>
              <p>{venue}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=500x500&margin=2&data=${encodeURIComponent(url)}`}
                alt={`QR Diana ${num}`}
              />
              <small>Escaneá para anotar tu partida</small>
              <code>{rel}</code>
            </div>
          );
        })}
      </div>
    </div>
  );
};
