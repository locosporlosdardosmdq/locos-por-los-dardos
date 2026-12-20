import React from 'react';
import { ClubBoardStationView } from '@/components/torneos/ClubBoardStationView';

interface DianaStationPageProps {
  params: Promise<{
    id: string;
    numero: string;
  }>;
}

export default async function DianaStationPage({ params }: DianaStationPageProps) {
  const resolved = await params;
  const tournamentId = decodeURIComponent(resolved.id);
  const parsedNum = Number(decodeURIComponent(resolved.numero));
  const boardNumber = Number.isFinite(parsedNum) && parsedNum >= 1 ? Math.min(32, Math.floor(parsedNum)) : 1;

  return <ClubBoardStationView tournamentId={tournamentId} boardNumber={boardNumber} />;
}
