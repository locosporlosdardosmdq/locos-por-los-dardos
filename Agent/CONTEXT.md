# CONTEXTO CALIENTE DEL PROYECTO • Locos por los Dardos (Límite Estricto: < 8 KB)

> **Directiva de Quota:** Este es el **único** archivo de lectura obligatoria al iniciar sesión. El historial cerrado vive en `Agent/archive/` y **NO debe leerse** salvo consulta puntual con búsqueda por palabra clave.

## 1. Stack & Infraestructura
- **Core:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React, PeerJS (WebRTC P2P), Canvas Confetti.
- **DB & Backend:** Supabase PostgreSQL (`ref: pufyeabrvrlikbgkjplz`, pooler `6543` / direct `5432`), `pg` / Supabase JS, API Routes con `ETag`/`Cache-Control` Edge para proteger *Vercel Fast Origin Transfer*.
- **Pagos, PWA & SEO/GEO:** Mercado Pago Checkout Pro + IPN Webhook; Service Worker `sw.js` v2 + TWA (`manifest.json`, `.well-known/assetlinks.json`); SEO/GEO global (`sitemap.ts`, `robots.txt`, `llms.txt`, JSON-LD `Schema.org` en `site-config.ts`).

## 2. Mapa Compacto de Rutas y Módulos
### Páginas (`src/app/`)
- `/` — Landing, Hero de torneos, accesos rápidos, ranking previo y sedes.
- `/torneos` — Listado de torneos activos, ligas e historial (`TournamentManager.tsx`).
- `/torneos/nuevo` — Página dedicada (sin modal) para crear torneo con *Calm Sport UI* y revelación progresiva estilo N01.
- `/torneos/[id]` — Ficha del torneo (Resumen, Inscriptos, Cuadro/Zonas, Podio, Pistas `ClubBoardsControlPanel` con QRs fijos) con **Vista Espectador** (`?modo=espectador`) y **Mesa de Control** (`?deskToken=...`).
- `/torneos/[id]/diana/[numero]` — Terminal táctil por QR fijo de cada diana física del club (`ClubBoardStationView`), auto-sincronizada con el cruce asignado.
- `/torneos/[id]/configuracion` y `/torneos/[id]/inscripcion` — Páginas dedicadas sin modales de configuración e inscripción.
- `/torneos/tv-bracket` — Vista pantalla completa para TV 32" sin scroll con cartelera de llamado a dianas en vivo (`NakkaTvBracketView.tsx`).
- `/anotador`, `/anotador/camara-movil` y `/anotador/camara-popout` — Marcador táctil en vivo X01 + Cricket (`DartScorer`, `X01Board`, `CricketBoard`), transmisor móvil de cámara trasera vía QR (`companion-camera.ts`) y 2ª pantalla TV WebRTC.
- `/entrenamiento` — Centro de Entrenamiento Diario sin modales (`TrainingCenter`, `Bobs27Drill`, `Checkout121Drill`, `AroundTheClockDrill`, `TrainingProgressPanel`) con 5° ámbito aislado `TRAINING` (`training-storage.ts`).
- `/jugadores` y `/jugadores/[id]` — Directorio federal/internacional (`PlayerDirectory`) y página pública de ficha + carta coleccionable (`UltimateDartsCard`).
- `/ranking` — Ranking nacional y cartelera de récords (`NationalRankings`, `MortalKombatStats`).
- `/perfil` — Registro, perfil deportivo, métricas separadas en 5 ámbitos (`RegisterAndProfile` + `TrainingProfileScopeCard`) y pestaña **Cámara & Audio Online** (`OnlineHardwareSettingsPanel`, compatible con cámaras USB de aros Autodarts + rotación + medidor de voz).
- `/asociacion` y `/reglamento` — Organigrama institucional, datos bancarios y reglamento oficial / baremo.
- `/superadmin` — Panel exclusivo `SUPERADMIN` (Inscriptos Presencial, Cuotas, Demografía + moderación `SUSPENDED`/`BLOCKED`/`DELETE` por email de registro con bloqueo de re-registro en `blocked_emails_v1`, Vitrinas, Comisión Directiva).
- `/tienda` — E-commerce preservado en código (oculto temporalmente de la navegación).

### APIs (`src/app/api/`) y Librerías (`src/lib/`)
- **APIs:** `/api/torneos` (CRUD + RBAC + ETag), `/api/jugadores` (PII masked + `RECORD_MATCH` + tabla SQL `player_match_history`), `/api/inscripciones`, `/api/salas` (salas 1v1), `/api/desafios` (notificaciones 1v1 dirigidas a jugador específico), `/api/auth`, `/api/config`, `/api/showcases`, `/api/sync/google-form`, `/api/checkout/mercadopago`, `/api/webhook/mercadopago`.
- **UI Kit & Anotador Modular:** `CalmSelect.tsx` (`SelectDropdown`, `MultiSelectCheckboxDropdown`, `CalmCheckboxRow`); `CheckoutDartsPrompt.tsx` (1/2/3 dardos al cierre), `MatchScoreSheetTable.tsx` (planilla 2 columnas con columna central `DARDOS` 3, 6, 9...), `ChallengePlayerPanel.tsx` y `ChallengeNotificationBanner.tsx`.
- **Libs clave:** `site-config.ts` (metadatos SSR/OpenGraph + JSON-LD `SoftwareApplication`), `bracket-engine.ts` (KO Simple, Doble Eliminación `de_gf_2`, `resolveCompetitorUnits`), `club-boards.ts` (asignación `Diana 1..N` sin colisiones y cierre atómico `PATCH /api/torneos`), `portrait-cutout.ts` (silueta IA WebP en navegador), `storage.ts` (retención permanente 100% torneos/ligas + 100 indiv. + 30 bot), `webrtc-room.ts`, `server-auth.ts`, `sound-effects.ts`.

## 3. Invariantes Vigentes de Arquitectura y UX (No Romper)
1. **Calm Sport UI (Cero Estrés Visual):** Prohibido anidar cajas con bordes neón de múltiples colores o filtrar jerga técnica interna al usuario (ej. *"Opción C"*, *"Nakka Security"*). Usar fondos oscuros sobrios (`#07090e` / `#0f1422`), bordes neutros (`border-slate-800`), un solo color de acento funcional y **revelación progresiva** (filas colapsadas que solo expanden sub-opciones al activarse, estilo N01).
2. **Política de Controles de Selección:**
   - Elección única (3+ opciones) en formularios/filtros $\rightarrow$ `SelectDropdown`.
   - Elección múltiple en formularios/filtros $\rightarrow$ `MultiSelectCheckboxDropdown` (desplegable con checkboxes).
   - Binarios Sí/No $\rightarrow$ Checkbox limpio de 1 clic en 1 línea (nunca desplegable de 2 opciones).
   - Tableros en vivo (`X01Board`, `CricketBoard`) $\rightarrow$ Botones táctiles directos de 1 toque (nunca desplegables en tiro).
3. **Política Anti-Modales:** Formularios de configuración, creación, inscripción y fichas viven en **rutas dedicadas** o paneles colapsables inline. Solo se admiten emergentes compactos para: (a) confirmaciones destructivas, (b) login contextual rápido, (c) resumen final post-partido y (d) popover rápido de acción sobre un cruce de la llave (`MatchDispatcher`). Prohibido `window.alert()` / `window.confirm()`.
4. **Identidad & Layout:** `BrandLogo` mantiene +25% de tamaño para Darderos MDQ. `AppSidebar` en desktop opera por hover puro (`lg:pl-20` fijo, 0 layout shift).
5. **Separación Estricta de 5 Ámbitos Estadísticos y Ranking Anual:** `INDIVIDUAL`, `LOCAL_LEAGUE` / `STANDALONE_TOURNAMENT` (aisladas por `byCompetitionId`), `NATIONAL_LEAGUE` (circuito anual individual y parejas: Online `1x`, Presencial `2x`, sin puntos para competencias oficiales PDC), `BOT` y `TRAINING` (100% aislados de métricas humanas competitivas).
6. **Seguridad & Cuota Vercel:** Nunca guardar avatares Base64 crudos pesados ni incrustarlos en `tournaments.data` (`sanitizeTournamentPayload`). Respetar `isAuthorizedAdmin()` / tokens en mutaciones y nunca hacer bypass de OTP en login ni acceder a Superadmin fuera de `marianodeux@gmail.com`.

## 4. Estado Actual & Próximos Pasos Prioritarios (Backlog Activo)
> **Hoja de ruta detallada por etapas (invocar de a 1 etapa por sesión):** ver `Agent/PLAN_LIDERAZGO_MUNDIAL.md`.
- [x] **Etapa 1–3 (`PLAN_LIDERAZGO_MUNDIAL.md`):** Pack SEO + GEO (`sitemap.ts`, `robots.txt`, `llms.txt`, `Schema.org`, SSR) + base TWA; Centro de Entrenamiento (`/entrenamiento` + ámbito aislado `TRAINING`); Automatización de Dianas en Club (`Diana 1..N`, llamado en TV 32" y QR fijo `/torneos/[id]/diana/[numero]`).
- [ ] **Etapa 4A (`PLAN_LIDERAZGO_MUNDIAL.md`):** AVG real automático en 1ª partida oficial + columna aislada `TRAINING` + filtros (`Liga`, `Nivel`, `País`, `Provincia`, `Localidad`) + **Sistema de Insignias/Récords** (`180s App/Oficiales`, `100+ Ton+`, `Mejor Leg/Set 501 DO`, `Campeón Nacional`, `Torneos Ganados` y `Podios`) en `UltimateDartsCard`, `/jugadores/[id]` y `/ranking`.
- [ ] **Etapa 4B (`PLAN_LIDERAZGO_MUNDIAL.md`):** Anotador 100% Offline-First + desmodalización `MatchGameSettings.tsx` + Multilenguaje (`ES / EN / PT-BR`).
- [ ] **Etapa 5 (`PLAN_LIDERAZGO_MUNDIAL.md` — Final de fase):** Lobby Mundial Abierto 1v1 en Vivo con matchmaking por AVG y filtro de cámara.
