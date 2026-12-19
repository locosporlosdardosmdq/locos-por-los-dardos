# CONTEXTO CALIENTE DEL PROYECTO • Locos por los Dardos (Límite Estricto: < 8 KB)

> **Directiva de Quota:** Este es el **único** archivo de lectura obligatoria al iniciar sesión. El historial cerrado vive en `Agent/archive/` y **NO debe leerse** salvo consulta puntual con búsqueda por palabra clave.

## 1. Stack & Infraestructura
- **Core:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React, PeerJS (WebRTC P2P), Canvas Confetti.
- **DB & Backend:** Supabase PostgreSQL (`ref: pufyeabrvrlikbgkjplz`, pooler `6543` / direct `5432`), `pg` / Supabase JS, API Routes con `ETag`/`Cache-Control` Edge para proteger *Vercel Fast Origin Transfer*.
- **Pagos & PWA:** Mercado Pago Checkout Pro + IPN Webhook; Service Worker `sw.js` v2 (Network-First HTML).

## 2. Mapa Compacto de Rutas y Módulos
### Páginas (`src/app/`)
- `/` — Landing, Hero de torneos, accesos rápidos, ranking previo y sedes.
- `/torneos` — Listado de torneos activos, ligas e historial (`TournamentManager.tsx`).
- `/torneos/nuevo` — Página dedicada (sin modal) para crear torneo con *Calm Sport UI* y revelación progresiva estilo N01.
- `/torneos/[id]` — Página dedicada del torneo (Resumen, Inscriptos, Cuadro/Zonas, Podio), con soporte sin login para **Vista Espectador** (`?modo=espectador`, llave en solo lectura + visor WebRTC de cámara en vivo `TournamentSpectatorLivePanel.tsx`) y **Modo Mesa de Control / Planillero** (`?deskToken=...`, acreditación y carga de resultados sin permisos destructivos).
- `/torneos/[id]/configuracion` — Página dedicada de configuración integral del torneo (reemplaza `EditTournamentModal`).
- `/torneos/[id]/inscripcion` — Página dedicada de inscripción y acreditación al torneo (reemplaza modales pesados de inscripción).
- `/torneos/tv-bracket` — Vista pantalla completa para TV 32" sin scroll (`NakkaTvBracketView.tsx`).
- `/anotador`, `/anotador/camara-movil` y `/anotador/camara-popout` — Marcador táctil en vivo X01 + Cricket (`DartScorer`, `X01Board`, `CricketBoard`), transmisor móvil de cámara trasera vía QR (`companion-camera.ts`) y 2ª pantalla TV WebRTC.
- `/jugadores` y `/jugadores/[id]` — Directorio federal/internacional (`PlayerDirectory`) y página pública de ficha + carta coleccionable (`UltimateDartsCard`).
- `/ranking` — Ranking nacional y cartelera de récords (`NationalRankings`, `MortalKombatStats`).
- `/perfil` — Registro, perfil deportivo, métricas separadas en 4 ámbitos (`RegisterAndProfile`) y pestaña **Cámara & Audio Online** (`OnlineHardwareSettingsPanel`, compatible con cámaras USB de aros Autodarts + rotación + medidor de voz).
- `/asociacion` y `/reglamento` — Organigrama institucional, datos bancarios y reglamento oficial / baremo.
- `/superadmin` — Panel exclusivo `SUPERADMIN` (Inscriptos Presencial, Cuotas, Demografía + moderación `SUSPENDED`/`BLOCKED`/`DELETE` por email de registro con bloqueo de re-registro en `blocked_emails_v1`, Vitrinas, Comisión Directiva).
- `/tienda` — E-commerce preservado en código (oculto temporalmente de la navegación).

### APIs (`src/app/api/`) y Librerías (`src/lib/`)
- **APIs:** `/api/torneos` (CRUD + RBAC + ETag), `/api/jugadores` (PII masked + `RECORD_MATCH` + tabla SQL `player_match_history`), `/api/inscripciones`, `/api/salas` (salas 1v1), `/api/desafios` (notificaciones 1v1 dirigidas a jugador específico), `/api/auth`, `/api/config`, `/api/showcases`, `/api/sync/google-form`, `/api/checkout/mercadopago`, `/api/webhook/mercadopago`.
- **UI Kit & Anotador Modular:** `CalmSelect.tsx` (`SelectDropdown`, `MultiSelectCheckboxDropdown`, `CalmCheckboxRow`); `CheckoutDartsPrompt.tsx` (1/2/3 dardos al cierre), `MatchScoreSheetTable.tsx` (planilla 2 columnas con columna central `DARDOS` 3, 6, 9...), `ChallengePlayerPanel.tsx` y `ChallengeNotificationBanner.tsx`.
- **Libs clave:** `bracket-engine.ts` (KO Simple, Doble Eliminación con Gran Final Reset `de_gf_2`, `resolveCompetitorUnits` para duplas), `portrait-cutout.ts` (recorte IA de silueta en navegador vía MediaPipe WebP transparente 0 costo servidor), `storage.ts` (retención permanente 100% de torneos/ligas oficiales + últimas 100 individuales + 30 bot local), `webrtc-room.ts`, `server-auth.ts`, `sound-effects.ts`.

## 3. Invariantes Vigentes de Arquitectura y UX (No Romper)
1. **Calm Sport UI (Cero Estrés Visual):** Prohibido anidar cajas con bordes neón de múltiples colores o filtrar jerga técnica interna al usuario (ej. *"Opción C"*, *"Nakka Security"*). Usar fondos oscuros sobrios (`#07090e` / `#0f1422`), bordes neutros (`border-slate-800`), un solo color de acento funcional y **revelación progresiva** (filas colapsadas que solo expanden sub-opciones al activarse, estilo N01).
2. **Política de Controles de Selección:**
   - Elección única (3+ opciones) en formularios/filtros $\rightarrow$ `SelectDropdown`.
   - Elección múltiple en formularios/filtros $\rightarrow$ `MultiSelectCheckboxDropdown` (desplegable con checkboxes).
   - Binarios Sí/No $\rightarrow$ Checkbox limpio de 1 clic en 1 línea (nunca desplegable de 2 opciones).
   - Tableros en vivo (`X01Board`, `CricketBoard`) $\rightarrow$ Botones táctiles directos de 1 toque (nunca desplegables en tiro).
3. **Política Anti-Modales:** Formularios de configuración, creación, inscripción y fichas viven en **rutas dedicadas** o paneles colapsables inline. Solo se admiten emergentes compactos para: (a) confirmaciones destructivas, (b) login contextual rápido, (c) resumen final post-partido y (d) popover rápido de acción sobre un cruce de la llave (`MatchDispatcher`). Prohibido `window.alert()` / `window.confirm()`.
4. **Identidad & Layout:** `BrandLogo` mantiene +25% de tamaño para Darderos MDQ. `AppSidebar` en desktop opera por hover puro (`lg:pl-20` fijo, 0 layout shift).
5. **Separación Estricta de Estadísticas y Ranking Anual:** `INDIVIDUAL`, `LOCAL_LEAGUE` / `STANDALONE_TOURNAMENT` (aisladas por `byCompetitionId`), `NATIONAL_LEAGUE` (circuito anual individual y parejas: Online `1x`, Presencial `2x`, sin puntos para competencias oficiales PDC), y `BOT` (100% aislado de métricas humanas).
6. **Seguridad & Cuota Vercel:** Nunca guardar avatares Base64 crudos pesados ni incrustarlos en `tournaments.data` (`sanitizeTournamentPayload`). Respetar `isAuthorizedAdmin()` / tokens en mutaciones y nunca hacer bypass de OTP en login ni acceder a Superadmin fuera de `marianodeux@gmail.com`.

## 4. Estado Actual & Próximos Pasos Prioritarios (Backlog Activo)
> **Hoja de ruta detallada por etapas (invocar de a 1 etapa por sesión):** ver `Agent/PLAN_LIDERAZGO_MUNDIAL.md`.
- [x] **Fase 0–2c:** Arquitectura Hot/Cold en `Agent/` (< 8 KB), controles `CalmSelect`, rutas dedicadas sin modales en Torneos/Jugadores, recorte IA de fotos + estudio Darderos MDQ, dardos de cierre + columna `DARDOS`, desafíos 1v1 dirigidos, QR real de celular como cámara (`camara-movil`), modos *Espectador* y *Mesa de Control* sin login forzado, moderación por email en `/superadmin` y aclaración oficial anual `x2` sin puntos PDC.
- [ ] **Etapa 1 (`PLAN_LIDERAZGO_MUNDIAL.md`):** Pack SEO + GEO (`sitemap.ts`, `llms.txt`, `Schema.org SoftwareApplication`, metadatos SSR por ruta) + preparación TWA Google Play.
- [ ] **Etapa 2 (`PLAN_LIDERAZGO_MUNDIAL.md`):** Centro de Entrenamiento Diario (`/entrenamiento`: *Bob's 27*, *121*, *Reloj*) con ámbito estadístico `TRAINING` aislado y métricas mínimas motivadoras (racha, PB vs 7d, % dobles clave).
- [ ] **Etapa 3 (`PLAN_LIDERAZGO_MUNDIAL.md`):** Automatización de Dianas en Club (`Diana 1..N`, asignación a TV 32" y QR fijo `/torneos/[id]/diana/[n]`).
- [ ] **Etapa 4 (`PLAN_LIDERAZGO_MUNDIAL.md`):** Anotador 100% Offline-First + Multilenguaje (`ES / EN / PT-BR`) + desmodalización pendiente de `MatchGameSettings.tsx`.
- [ ] **Etapa 5 (`PLAN_LIDERAZGO_MUNDIAL.md` — Final de fase):** Lobby Mundial Abierto 1v1 en Vivo con matchmaking por AVG y filtro de cámara.
