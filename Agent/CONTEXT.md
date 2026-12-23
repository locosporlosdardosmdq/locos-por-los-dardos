# CONTEXTO CALIENTE DEL PROYECTO • Locos por los Dardos (Límite Estricto: < 8 KB)

> **Directiva de Quota:** Este es el **único** archivo de lectura obligatoria al iniciar sesión. El historial cerrado vive en `Agent/archive/` y **NO debe leerse** salvo consulta puntual con búsqueda por palabra clave.

## 1. Stack & Infraestructura
- **Core:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React, PeerJS (WebRTC P2P), Canvas Confetti.
- **DB & Backend:** Supabase PostgreSQL (`ref: pufyeabrvrlikbgkjplz`, pooler `6543` / direct `5432`), `pg` / Supabase JS, API Routes con `ETag`/`Cache-Control` Edge para proteger *Vercel Fast Origin Transfer*.
- **Pagos, PWA & SEO/GEO:** Mercado Pago Checkout Pro + IPN Webhook; Service Worker `sw.js` v3 + TWA (`manifest.json`, `.well-known/assetlinks.json`); SEO/GEO global (`sitemap.ts`, `robots.txt`, `llms.txt`, JSON-LD `Schema.org` en `site-config.ts`).

## 2. Mapa Compacto de Rutas y Módulos
### Páginas (`src/app/`)
- `/` — Landing MDQ/Torneos con *top strip* (`LandingMembershipTopStrip`), cartelera regional prioritaria solo para miembros de asociaciones externas aprobadas (`RegionalAssociationHomeSpotlight`) y Hero/Ranking MDQ intactos por defecto.
- `/membresia` — Página dedicada sin modales (`MembershipPageClient`): `FOUNDER_LIFETIME` gratuita, prueba 14d + 2 meses 50% OFF, precios ARS en múltiplos de `$500` + pasarela USD y tabla Pro-Torneos.
- `/a/[slug]` y `/asociacion/solicitar` — Portal regional federado (`RegionalAssociationPortalClient` + `RegionalAssociationAdminEditor`) con preselección de idioma y vinculación al registro; formulario público de alta sin modales (`AssociationApplicationForm`, `PENDING_APPROVAL`).
- `/diana/[numero]` y `/a/[slug]/diana/[numero]` — Estación QR permanente de pared por diana física del club (`PermanentClubBoardResolver`), auto-conectada al torneo/fecha de liga activo en esa pista (o modo libre si no hay torneo). `/diana/carteles` — hoja A4 2x2 imprimible con los QR (`BoardQrPrintSheet`).
- `/torneos`, `/torneos/nuevo`, `/torneos/[id]`, `/torneos/[id]/diana/[numero]`, `/torneos/[id]/configuracion`, `/torneos/[id]/inscripcion` (acreditación masiva con `MultiSelectCheckboxDropdown` + invitados `guest-*` sin stats en `TournamentGuestBatchField` y `TournamentPaymentTransferBox`) y `/torneos/tv-bracket` — Gestor completo Calm UI sin modales (`TournamentManager`, `TournamentGroupStage`, `TournamentZoneCard`, `ClubBoardsControlPanel`, `ClubBoardsQrPosterSheet`, `NakkaTvBracketView`).
- `/anotador`, `/anotador/camara-movil` y `/anotador/camara-popout` — Marcador táctil Offline-First X01 + Cricket (`DartScorer`, `MatchGameSettings`, `X01Board`, `CricketBoard`), Bot Adaptativo 10 niveles, cámara QR/USB y TV WebRTC.
- `/entrenamiento` — Centro de Entrenamiento Diario + **Plan Semanal 45 min** (`TrainingCenter`, `WeeklyRoutine45View`, `WeeklyProgressCyclePanel`, `AroundTheClockDrill` 6 modos, `ScoringTargetDrill` 100 al 20 / Cover Shot, `Bobs27Drill` + planilla, `Catch40Drill`, `HighscoreDrill`, `Checkout121Drill`, `AdaptiveBotDrill`, `TrainingProgressPanel`) en 5° ámbito aislado `TRAINING`.
- `/jugadores`, `/jugadores/[id]` y `/ranking` — Directorio escalable con filtros `CalmSelect`, vitrina de insignias/récords (`PlayerBadgesShowcase`), `UltimateDartsCard` y ranking con AVG real desde 1ª partida.
- `/perfil`, `/asociacion` y `/reglamento` — Perfil con 5 ámbitos estadísticos + Cámara/Audio Online; organigrama institucional MDQ/Argentina + datos bancarios; reglamento oficial.
- `/superadmin` — Panel `SUPERADMIN` (Inscriptos, Cuotas, **Administración Jugadores** con control de altas/vencimientos y **Ficha de Cobros inline** `SuperadminPlayerBillingPanel`, Vitrinas, Comisión, Membresías `SuperadminMembershipsPanel` y **Asociaciones Regionales** `SuperadminAssociationsPanel`).

### APIs (`src/app/api/`) y Librerías (`src/lib/`)
- **APIs:** `/api/torneos` (CRUD + RBAC `ASSOCIATION_ADMIN` + blindaje `NATIONAL_LEAGUE` + ETag), `/api/jugadores` (PII masked + ETag + `RECORD_MATCH` blindado por `countryCode: 'AR'` + `membership`), `/api/membresia` (config + consolidación `FOUNDER_LIFETIME` + cobros manuales `RECORD_MANUAL_PAYMENT` + ETag), `/api/asociaciones` (alta + moderación Superadmin + edición acotada `ASSOCIATION_ADMIN` + ETag), `/api/inscripciones`, `/api/salas`, `/api/desafios`, `/api/auth`, `/api/config`, `/api/showcases`, `/api/checkout/mercadopago`, `/api/webhook/mercadopago`.
- **Libs clave:** `site-config.ts`, `i18n.tsx` (`ES / EN / PT-BR`), `membership.ts` + `use-membership.ts`, `associations.ts` + `use-active-association.ts`, `adaptive-bot.ts`, `training-storage.ts`, `training-routine-45m.ts`, `offline-sync.ts`, `bracket-engine.ts`, `group-stage-engine.ts`, `club-boards.ts`, `player-badges.ts`, `player-media.ts`, `tournament-honors.ts`, `player-filters.ts`, `storage.ts`, `webrtc-room.ts`, `camera-stream.ts`, `server-auth.ts`.

## 3. Invariantes Vigentes de Arquitectura y UX (No Romper)
1. **Calm Sport UI & Controles:** Fondos `#07090e` / `#0f1422`, bordes `border-slate-800`, revelación progresiva. `SelectDropdown` y `MultiSelectCheckboxDropdown` renderizan en `createPortal` (`useFloatingDropdown.ts` con auto-flip vertical) inmunes a `overflow-hidden`, Checkbox 1 línea para Sí/No, y botones táctiles 1 toque en `X01Board`/`CricketBoard`.
2. **Política Anti-Modales:** Formularios, cobros, alta de asociaciones, creación e inscripciones viven en **rutas dedicadas** o paneles inline. Prohibido `window.alert()` / `window.confirm()`.
3. **Identidad & Tenant Fundador:** `darderos-mdq` + Sociedad de Fomento intactos por defecto para visitantes y jugadores de Argentina. `BrandLogo` +25% Darderos MDQ; `AppSidebar` por hover (`lg:pl-20` fijo).
4. **5 Ámbitos Estadísticos & Blindaje Nacional:** `INDIVIDUAL`, `LOCAL_LEAGUE` / `STANDALONE_TOURNAMENT`, `NATIONAL_LEAGUE` (exclusivo Argentina `countryCode === 'AR'` y `SUPERADMIN`: Online `1x`, Presencial `2x`, sin puntos PDC), `BOT` y `TRAINING` (100% aislados).
5. **Seguridad & Cuota Vercel:** `ETag`/`304`, sin Base64 pesados, `document.hidden` en polling, `isAuthorizedAdmin()` en mutaciones y Superadmin exclusivo `marianodeux@gmail.com`.

## 4. Estado Actual & Próximos Pasos Prioritarios (Backlog Activo)
> **Hoja de ruta detallada (1 etapa por sesión):** ver `Agent/PLAN_LIDERAZGO_MUNDIAL.md`.
- [x] **Etapas 1–5B Completadas:** SEO/GEO/TWA; `/entrenamiento` + Bot 10 Niveles; Dianas Club + **QR Permanente de Pared `/diana/[numero]`** + Cola Offline; AVG oficial desde 1ª partida + Insignias + i18n menú (`menuPlacement="top"`); `/membresia` (`FOUNDER_LIFETIME`, 14d + 2m 50% OFF, múltiplos `$500 ARS` + **Ficha de Cobros inline en Administración Jugadores**); **Asociaciones Regionales Internacionales** (`/asociacion/solicitar`, `/a/[slug]`, rol `ASSOCIATION_ADMIN` y blindaje `NATIONAL_LEAGUE`).
- [ ] **Etapa 6 (Final):** Lobby Mundial Abierto 1v1 en Vivo con matchmaking por AVG y filtro de cámara.
- [ ] **Pendiente Posterior (No urgente):** Extender diccionarios i18n (`EN` / `PT-BR`) al 100% de textos internos de vistas secundarias (actualmente focalizado en menú/navegación).

