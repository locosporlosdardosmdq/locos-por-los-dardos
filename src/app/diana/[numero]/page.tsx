import React from 'react';
import { PermanentClubBoardResolver } from '@/components/torneos/PermanentClubBoardResolver';

interface PermanentDianaPageProps {
  params: Promise<{
    numero: string;
  }>;
}

export default async function PermanentDianaPage({
  params,
}: PermanentDianaPageProps) {
  const resolved = await params;
  const parsedNum = Number(decodeURIComponent(resolved.numero));
  const boardNumber =
    Number.isFinite(parsedNum) && parsedNum >= 1
      ? Math.min(32, Math.floor(parsedNum))
      : 1;

  return <PermanentClubBoardResolver boardNumber={boardNumber} />;
}
