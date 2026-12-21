# CONTEXTO CALIENTE DEL PROYECTO • Locos por los Dardos (Límite Estricto: < 8 KB)

> **Directiva de Quota:** Este es el **único** archivo de lectura obligatoria al iniciar sesión. El historial cerrado vive en `Agent/archive/` y **NO debe leerse** salvo consulta puntual con búsqueda por palabra clave.

## 1. Stack & Infraestructura
- **Core:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React, PeerJS (WebRTC P2P), Canvas Confetti.
- **DB & Backend:** Supabase PostgreSQL (`ref: pufyeabrvrlikbgkjplz`, pooler `6543` / direct `5432`), `pg` / Supabase JS, API Routes con `ETag`/`Cache-Control` Edge para proteger *Vercel Fast Origin Transfer*.
- **Pagos, PWA & SEO/GEO:** Mercado Pago Checkout Pro + IPN Webhook; Service Worker `sw.js` v2 + TWA (`manifest.json`, `.well-known/assetlinks.json`); SEO/GEO global (`sitemap.ts`, `robots.txt`, `llms.txt`, JSON-LD `Schema.org` en `site-config.ts`).

## 2. Mapa Compacto de Rutas y Módulos
### Páginas (`src/app/`)
- `/` — Landing MDQ/Torneos con *top strip* angosto no invasivo (`LandingMembershipTopStrip`), Hero de torneos, accesos rápidos, ranking previo y sedes.
- `/membresia` — Página dedicada sin modales (`MembershipPageClient`) con beneficio `FOUNDER_LIFETIME` gratuito, prueba 14 días + 2 meses 50% OFF, precios ARS en múltiplos de `$500` (Mercado Pago) + pasarela USD internacional y tabla transparente Pro-Torneos.
- `/torneos` — Listado de torneos activos, ligas e historial (`TournamentManager.tsx`).
- `/torneos/nuevo` — Página dedicada (sin modal) para crear torneo con *Calm Sport UI* y revelación progresiva estilo N01.
- `/torneos/[id]` — Ficha del torneo (Resumen, Inscriptos, Cuadro/Zonas, Podio, Pistas `ClubBoardsControlPanel` con QRs fijos) con **Vista Espectador** (`?modo=espectador`) y **Mesa de Control** (`?deskToken=...`).
- `/torneos/[id]/diana/[numero]` — Terminal táctil por QR fijo de cada diana física del club (`ClubBoardStationView`), auto-sincronizada con el cruce asignado.
- `/torneos/[id]/configuracion` y `/torneos/[id]/inscripcion` — Páginas dedicadas sin modales de configuración e inscripción.
- `/torneos/tv-bracket` — Vista pantalla completa para TV 32" sin scroll con cartelera de llamado a dianas en vivo (`NakkaTvBracketView.tsx`).
- `/anotador`, `/anotador/camara-movil` y `/anotador/camara-popout` — Marcador táctil Offline-First X01 + Cricket (`DartScorer`, `MatchGameSettings` desmodalizado + `MatchRivalSelectorPanel`, `X01Board`, `CricketBoard`), Bot Adaptativo 10 niveles, cámara móvil vía QR (`companion-camera.ts`) y 2ª pantalla TV WebRTC.
- `/entrenamiento` — Centro de Entrenamiento Diario sin modales (`TrainingCenter`, `Bobs27Drill`, `Checkout121Drill`, `AroundTheClockDrill`, `AdaptiveBotDrill` 10 niveles `20–105 AVG`, `TrainingProgressPanel`) con 5° ámbito aislado `TRAINING` (`training-storage.ts`).
- `/jugadores` y `/jugadores/[id]` — Directorio escalable con filtros `CalmSelect` (`PlayerDirectory`) y ficha pública con vitrina de insignias/récords (`PlayerBadgesShowcase`) + pines metálicos en `UltimateDartsCard`.
- `/ranking` — Ranking oficial con AVG real desde 1ª partida, columna aislada `TRAINING`, vitrina de récords transferibles y cartelera (`NationalRankings`, `MortalKombatStats`).
- `/perfil` — Registro, perfil deportivo con AVG oficial automático tras debutar, métricas separadas en 5 ámbitos (`RegisterAndProfile` + `TrainingProfileScopeCard`) y pestaña **Cámara & Audio Online** (`OnlineHardwareSettingsPanel`).
- `/asociacion` y `/reglamento` — Organigrama institucional, datos bancarios y reglamento oficial / baremo.
- `/superadmin` — Panel `SUPERADMIN` (Inscriptos, Cuotas, Demografía + padrón modular `SuperadminPlayersRoster`, Vitrinas, Comisión, Membresías & Corte Fundadores `SuperadminMembershipsPanel`).
- `/tienda` — E-commerce preservado en código (oculto en nav).

### APIs (`src/app/api/`) y Librerías (`src/lib/`)
- **APIs:** `/api/torneos` (CRUD + RBAC + ETag), `/api/jugadores` (PII masked + ETag + `RECORD_MATCH` + `membership`), `/api/membresia` (config + consolidación `FOUNDER_LIFETIME` + ETag), `/api/inscripciones`, `/api/salas` (1v1), `/api/desafios` (retos 1v1), `/api/auth`, `/api/config`, `/api/showcases`, `/api/sync/google-form`, `/api/checkout/mercadopago`, `/api/webhook/mercadopago`.
- **UI Kit & Módulos:** `CalmSelect.tsx`, `LanguageSwitcher.tsx`, `OfflineSyncStatusBadge.tsx`, `SoftPaywallNoticeCard.tsx`, `ProfileMembershipStatusBanner.tsx`, `MatchRivalSelectorPanel.tsx`, `MatchFormatRulesPanel.tsx`, `CheckoutDartsPrompt.tsx`, `MatchScoreSheetTable.tsx`, `ChallengePlayerPanel.tsx`.
- **Libs clave:** `site-config.ts` (SSR/OG + JSON-LD), `i18n.tsx` (`ES / EN / PT-BR`), `membership.ts` + `use-membership.ts` (`FOUNDER_LIFETIME` / `TRIAL_14D` / `50% OFF` / múltiplos `$500 ARS`), `adaptive-bot.ts`, `offline-sync.ts`, `bracket-engine.ts`, `club-boards.ts`, `player-badges.ts` + `tournament-honors.ts` + `player-filters.ts`, `portrait-cutout.ts`, `storage.ts`, `webrtc-room.ts`, `server-auth.ts`.

## 3. Invariantes Vigentes de Arquitectura y UX (No Romper)
1. **Calm Sport UI:** Prohibido anidar cajas neón multicolores o mostrar jerga técnica interna al usuario. Fondos oscuros sobrios (`#07090e` / `#0f1422`), bordes `border-slate-800`, un solo acento funcional y **revelación progresiva** (estilo N01).
2. **Política de Controles de Selección:**
   - Elección única (3+ opciones) en formularios/filtros $\rightarrow$ `SelectDropdown`.
   - Elección múltiple en formularios/filtros $\rightarrow$ `MultiSelectCheckboxDropdown` (desplegable con checkboxes).
   - Binarios Sí/No $\rightarrow$ Checkbox limpio de 1 clic en 1 línea (nunca desplegable de 2 opciones).
   - Tableros en vivo (`X01Board`, `CricketBoard`) $\rightarrow$ Botones táctiles directos de 1 toque (nunca desplegables en tiro).
3. **Política Anti-Modales:** Formularios, creación, inscripción, planes y fichas viven en **rutas dedicadas** o paneles inline. Solo emergentes compactos para: confirmaciones destructivas, login rápido, resumen post-partido y popover `MatchDispatcher`. Prohibido `window.alert()` / `window.confirm()`.
4. **Identidad & Layout:** `BrandLogo` mantiene +25% de tamaño para Darderos MDQ. `AppSidebar` en desktop opera por hover puro (`lg:pl-20` fijo, 0 layout shift).
5. **Separación Estricta de 5 Ámbitos Estadísticos y Ranking Anual:** `INDIVIDUAL`, `LOCAL_LEAGUE` / `STANDALONE_TOURNAMENT` (aisladas por `byCompetitionId`), `NATIONAL_LEAGUE` (circuito anual individual y parejas: Online `1x`, Presencial `2x`, sin puntos para competencias oficiales PDC), `BOT` y `TRAINING` (100% aislados de métricas humanas competitivas).
6. **Seguridad & Cuota Vercel:** Nunca guardar avatares Base64 crudos pesados ni incrustarlos en `tournaments.data` (`sanitizeTournamentPayload`). Respetar `isAuthorizedAdmin()` / tokens en mutaciones y nunca hacer bypass de OTP en login ni acceder a Superadmin fuera de `marianodeux@gmail.com`.

## 4. Estado Actual & Próximos Pasos Prioritarios (Backlog Activo)
> **Hoja de ruta detallada (1 etapa por sesión):** ver `Agent/PLAN_LIDERAZGO_MUNDIAL.md`.
- [x] **Etapas 1–5A:** SEO/GEO/TWA; `/entrenamiento` (`TRAINING`) + Bot Adaptativo 10 Niveles + `MatchGameSettings` sin modales; Dianas Club (`Diana 1..N`, TV 32", QR `/diana/[numero]`) + Cola Offline (`offline-sync.ts`, `sw.js` v3); AVG oficial desde 1ª partida + filtros `CalmSelect` + Insignias/Récords + i18n (`ES / EN / PT-BR`); Comercialización `/membresia` (`FOUNDER_LIFETIME` gratuita registrados al corte, 14d gratis + 2 meses 50% OFF, múltiplos `$500 ARS` Mercado Pago + paywall suave pro-torneos).
- [ ] **Etapa 5B:** **Asociaciones Regionales Internacionales** (`darderos-mdq` + Sociedad de Fomento intactos por defecto; alta `/asociacion/solicitar` aprobada por `SUPERADMIN`; rol `ASSOCIATION_ADMIN` acotado a sus `LOCAL_LEAGUE`/sede; ingreso `/a/[slug]` + menú dinámico y blindaje `NATIONAL_LEAGUE` por `countryCode`).
- [ ] **Etapa 6 (Final):** Lobby Mundial Abierto 1v1 en Vivo con matchmaking por AVG y filtro de cámara.
