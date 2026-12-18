---
description: Reglas de seguridad, protección de PII, cuota Vercel Edge y persistencia PostgreSQL/Supabase para API Routes y storage (src/app/api y src/lib).
trigger: model_decision
---

# Reglas de Backend, Seguridad y Cuota Cloud

- **Protección de PII y Auth:** Enmascarar DNI, email, teléfono y datos dietéticos en lecturas públicas; exigir `isAuthorizedAdmin()` (o autorización por recurso) en mutaciones. Nunca restaurar bypasses sin OTP ni acceso admin fuera de `marianodeux@gmail.com`.
- **Protección de Cuota Vercel (*Fast Origin Transfer*):**
  - Mantener `ETag` / `304 Not Modified` y `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` en lecturas públicas.
  - Prohibido guardar imágenes Base64 crudas sin comprimir a WebP liviano o incrustarlas dentro de `tournaments.data` (`sanitizeTournamentPayload`).
  - Todo polling en cliente debe respetar `document.hidden` para pausarse en segundo plano.
