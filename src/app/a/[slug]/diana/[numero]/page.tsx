import React from 'react';
import { PermanentClubBoardResolver } from '@/components/torneos/PermanentClubBoardResolver';

interface RegionalDianaPageProps {
  params: Promise<{
    slug: string;
    numero: string;
  }>;
}

export default async function RegionalDianaPage({
  params,
}: RegionalDianaPageProps) {
  const resolved = await params;
  const slug = decodeURIComponent(resolved.slug);
  const parsedNum = Number(decodeURIComponent(resolved.numero));
  const boardNumber =
    Number.isFinite(parsedNum) && parsedNum >= 1
      ? Math.min(32, Math.floor(parsedNum))
      : 1;

  return (
    <PermanentClubBoardResolver
      associationSlug={slug}
      boardNumber={boardNumber}
    />
  );
}
