import { Suspense } from 'react';
import { BoardQrPrintSheet } from '@/components/torneos/BoardQrPrintSheet';

export default function CartelesDianasPage() {
  return (
    <Suspense fallback={null}>
      <BoardQrPrintSheet />
    </Suspense>
  );
}
