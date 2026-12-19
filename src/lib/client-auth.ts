import { ADMIN_MASTER_PASSWORD } from './constants';

/**
 * Retorna las cabeceras de autorización necesarias para peticiones administrativas
 * a los endpoints /api/torneos, /api/inscripciones y /api/jugadores.
 */
export function getAdminRequestHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-admin-pin': ADMIN_MASTER_PASSWORD,
  };
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const deskToken = params.get('deskToken');
    if (deskToken) {
      headers['x-desk-token'] = deskToken;
    }
  }
  return headers;
}
