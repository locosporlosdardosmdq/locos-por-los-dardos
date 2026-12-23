# Registro Compacto de Sesiones (Máx. 8-10 líneas por sesión)
> Historial completo de Sesiones 01 a 67 archivado en `Agent/archive/SESSIONS_01_67.md`.

## [Sesión 86] - 2026-12-23
- **Objetivo:** Torneo "Fin de Año 2026" mostraba 4 zonas aunque la config decía 3 zonas / hasta 5 por zona.
- **Causa:** el sorteo guardado (`groupStageData.isDrawn`) tenía prioridad sobre la configuración y nunca se regeneraba.
- **Cambios:** `hasPlayedGroupMatches` en `group-stage-engine.ts`; `TournamentSettingsForm.tsx` descarta el sorteo si cambió la config de zonas y no hay cruces jugados; `TournamentGroupStage.tsx` re-distribuye automáticamente un sorteo obsoleto sin partidos jugados.
- **Estado:** `npx tsc --noEmit` OK, push a `dev`.

## [Sesión 85] - 2026-12-23
- **Objetivo:** Acreditación masiva por casillas en `/torneos/[id]/inscripcion` y jugador invitado con nombre libre, sin estadísticas.
- **Cambios:** `MultiSelectCheckboxDropdown` + nuevos `TournamentGuestBatchField.tsx` y `TournamentPaymentTransferBox.tsx`; invitados `guest-*` / `isGuest` (ya no crean perfil en `/api/jugadores`); blindaje en `storage.ts` (`isExplicitGuestPlayer`), `RECORD_MATCH`, `DartScorer`, `club-boards.ts`, tabla de liga y `tournament-honors.ts`; badge "Invitado" en lista de inscriptos.
- **Estado:** `npx tsc --noEmit` OK, push a `dev`.

## [Sesión 84] - 2026-12-23
- **Objetivo:** Año duplicado (2027 2026) en el título del Gran Torneo y QR de dianas imprimibles en una sola hoja A4.
- **Cambios:** `TournamentHeroBanner.tsx` y `GrandTournamentEnrollModal.tsx` solo agregan `heroSettings.year` si el título no trae ya un año; nueva ruta `/diana/carteles` (`BoardQrPrintSheet.tsx`, grilla 2x2 A4, `@page` sin márgenes, auto-print) abierta desde `ClubBoardsQrPosterSheet.tsx`.
- **Estado:** `npx tsc --noEmit` OK, push a `dev`.

## [Sesión 83] - 2026-12-23
- **Objetivo:** Resolver filtración de foto y logo de `ICEMAN` en perfiles de otros jugadores (ej. Gabriel Rubio / `ZEUS`, Víctor Albaitero / `CARPO`) y habilitar el borrado real de foto en PostgreSQL.
- **Cambios:** Creado `src/lib/player-media.ts` (`isIcemanIdentity`, `sanitizePlayerMedia`, `resolveSafePlayerAvatar`); eliminado fallback `/images/iceman-perfil.png` en `/api/auth`, `DartScorer`, `MatchGameSettings`, `OnlineRoomModal`, `TournamentManager`, `TournamentSettingsForm` y `SuperadminPlayerRow`; corregido `COALESCE` en `POST /api/jugadores` para soportar `clearPhoto` y limpiar assets ajenos; auto-saneamiento de `localStorage` en `storage.ts` y `RegisterAndProfile.tsx` + blindaje en `UltimateDartsCard.tsx` y `PlayerDirectory.tsx`; saneadas filas contaminadas en Supabase `profiles`.
- **Estado:** `npx tsc --noEmit` OK (0 errores), `Agent/CONTEXT.md` `< 8 KB` verificado y push a `dev`.

## [Sesión 82] - 2026-12-22
- **Objetivo:** Sumar a `/entrenamiento` los juegos estilo *My Dart Training* + **Rutina Semanal de 45 min** (4 hojas Excel), corregir el tope fijo de 3 jugadores en tablas de zonas (4 zonas × 4 jugadores) y aplicar estética *Calm Sport UI* con desplegables `CalmSelect` en torneos.
- **Cambios:** Creados `ScoringTargetDrill.tsx` (100 al 20 / Cover Shot), `Catch40Drill.tsx` (61–100), `HighscoreDrill.tsx` (7/10/15R), `WeeklyRoutine45View.tsx`, `WeeklyProgressCyclePanel.tsx`, `Bobs27SheetCollapsible.tsx`, `training-routine-45m.ts`, `group-stage-engine.ts` y `TournamentZoneCard.tsx` (todos `< 350` líneas); ampliado `AroundTheClockDrill.tsx` a 6 modos/5 segmentos; corregido `distributeIntoZones` (`targetPlayersPerZone` en vez de `3`) y sincronizado `TournamentSettingsForm.tsx`; migrados selectores/herramientas de `TournamentGroupStage.tsx` y `TournamentManager.tsx` a `SelectDropdown` conservando colores de puntos en tablas.
- **Estado:** `npx tsc --noEmit` OK (0 errores), `Agent/CONTEXT.md` `< 8 KB` verificado y push a `dev`.

- **2026-12-21** Cámara: config/prueba colapsable antes de iniciar partida (CameraSetupCollapsible en MatchGameSettings) + apertura robusta de cámaras USB (src/lib/camera-stream.ts: deviceId exact, sin max, reintento sin audio) usada en X01Board y OnlineHardwareSettingsPanel. tsc OK.

## [Sesión 81] - 2026-12-21
- **Objetivo:** Corregir de raíz el recorte visual de opciones al elegir cantidad de dianas (`ClubBoardsControlPanel`) y blindar todos los desplegables `CalmSelect` contra contenedores con `overflow-hidden` / `overflow-x-auto`.
- **Cambios:** Extraído hook modular `src/components/ui/useFloatingDropdown.ts` (`position: fixed` + auto-flip vertical + reposicionamiento en scroll/resize); migrados `SelectDropdown` y `MultiSelectCheckboxDropdown` (`src/components/ui/CalmSelect.tsx`) a `createPortal(..., document.body)`; protegido hover de `AppSidebar.tsx` con `[data-calm-select-portal="true"]`; eliminado `overflow-hidden` en `ClubBoardsControlPanel.tsx` y unificadas opciones `1..32` dianas (`searchable={false}`) con `TournamentSettingsForm.tsx`.
- **Estado:** `npx tsc --noEmit` OK (0 errores), `Agent/CONTEXT.md` `< 8 KB` verificado y sincronizado en rama `dev`.

## [Sesión 80] - 2026-12-21
- **Objetivo:** Ejecutar **Etapa 5B** (*Asociaciones Regionales Internacionales*), corregir recorte del desplegable de idioma, renombrar **Administración Jugadores** con **Ficha de Cobros inline** estilo Deusx y habilitar **Estación QR Permanente de Pared** (`/diana/[numero]`).
- **Cambios:** Creados `src/lib/associations.ts`, `use-active-association.ts`, `/api/asociaciones` (ETag + RBAC), `/asociacion/solicitar` (`AssociationApplicationForm`), `/a/[slug]` (`RegionalAssociationPortalClient` + `RegionalAssociationAdminEditor`), `RegionalAssociationHomeSpotlight`, `SuperadminAssociationsPanel`, `SuperadminPlayerBillingPanel`, `PermanentClubBoardResolver` (`/diana/[numero]` + `/a/[slug]/diana/[numero]`); añadidos `menuPlacement="top"` / auto-flip en `CalmSelect`/`LanguageSwitcher`, cobros manuales `RECORD_MANUAL_PAYMENT` en `/api/membresia`, filtros/vencimientos en `SuperadminPlayersRoster` y blindaje `NATIONAL_LEAGUE` (`countryCode: 'AR'`) en `/api/torneos` y `/api/jugadores`.
- **Estado:** `npx tsc --noEmit` OK (0 errores), `Agent/CONTEXT.md` `< 8 KB` verificado y sincronizado en rama `dev`.

## [Sesión 79] - 2026-12-21
- **Objetivo:** Ejecutar completa la **Etapa 5A** de `PLAN_LIDERAZGO_MUNDIAL.md` (Comercialización, Membresía Fundadores Vitalicia `FOUNDER_LIFETIME`, prueba 14 días + 2 meses al 50% OFF, ruta `/membresia`, *top strip* angosto en `/`, Mercado Pago en múltiplos de `$500 ARS` y Paywall Suave Pro-Torneos).
- **Cambios:** Creados `src/lib/membership.ts`, `src/lib/use-membership.ts`, `src/app/api/membresia/route.ts` (ETag + auditoría/consolidación de fundadores), `src/app/membresia/page.tsx`, `MembershipPageClient.tsx`, `LandingMembershipTopStrip.tsx`, `SoftPaywallNoticeCard.tsx`, `ProfileMembershipStatusBanner.tsx` y `SuperadminMembershipsPanel.tsx` (todos `< 350` líneas, 0 modales); integrados `/api/jugadores`, `/api/checkout/mercadopago` + `/api/webhook/mercadopago` idempotente, `TrainingCenter.tsx`, `MatchGameSettings.tsx`, `/torneos/nuevo`, `/torneos/[id]/inscripcion`, `RegisterAndProfile.tsx`, `AppSidebar.tsx`, `/superadmin`, `site-config.ts` (`Schema.org`), `sitemap.ts`, `llms.txt` e `i18n-dictionaries.ts`.
- **Estado:** `npx tsc --noEmit` OK (0 errores), `Agent/CONTEXT.md` `< 8 KB` verificado y sincronizado en rama `dev`.

## [Sesión 78] - 2026-12-20
- **Objetivo:** Ejecutar completa la **Etapa 4B** de `PLAN_LIDERAZGO_MUNDIAL.md` (Bot Adaptativo de 10 niveles `20–105 AVG`, desmodalización total de `MatchGameSettings.tsx`, cola de sincronización Offline-First idempotente e internacionalización `ES / EN / PT-BR`).
- **Cambios:** Creados `src/lib/adaptive-bot.ts`, `src/components/entrenamiento/AdaptiveBotDrill.tsx`, `src/components/anotador/MatchRivalSelectorPanel.tsx`, `MatchFormatRulesPanel.tsx`, `src/lib/offline-sync.ts`, `src/components/layout/OfflineSyncStatusBadge.tsx`, `src/lib/i18n.tsx` (`+ i18n-dictionaries.ts`) y `src/components/layout/LanguageSwitcher.tsx` (todos `< 350` líneas, 0 modales nuevos); refactorizado `MatchGameSettings.tsx` de 1016 a ~345 líneas eliminando 5 modales; integrado conteo exacto de dardos del Bot en `X01Board.tsx`, registro de `"Máximo Nivel Vencido"` en `TRAINING`, caché offline `public/sw.js` v3 y soporte sin Wi-Fi en `ClubBoardStationView.tsx`.
- **Estado:** `npx tsc --noEmit` OK (0 errores), documentada **Etapa 5B** (*Asociaciones Regionales Internacionales* con `darderos-mdq` por defecto, aprobación `SUPERADMIN` y rol `ASSOCIATION_ADMIN`), `Agent/CONTEXT.md` `< 8 KB` verificado y sincronizado en rama `dev`.

## [Sesión 77] - 2026-12-20
- **Objetivo:** Ejecutar completa la **Etapa 4A** de `PLAN_LIDERAZGO_MUNDIAL.md` (AVG oficial automático en 1ª partida, columna aislada `TRAINING`, filtros escalables `CalmSelect`, Sistema de Insignias/Récords y extracción modular del padrón `/superadmin`).
- **Cambios:** Creados `src/lib/player-badges.ts`, `src/lib/tournament-honors.ts`, `src/lib/player-filters.ts`, `src/components/jugadores/PlayerBadgesShowcase.tsx`, `src/components/superadmin/SuperadminPlayersRoster.tsx` y `SuperadminPlayerRow.tsx` (todos `< 350` líneas, 0 modales nuevos); añadido `bestSetDarts` y validación estricta `501 DO` en `storage.ts` y `DartScorer.tsx`; reemplazo automático de AVG declarado + recálculo de nivel en `/api/jugadores` (+ ETag `304`), `server-players.ts` y `RegisterAndProfile.tsx`; actualizados `NationalRankings.tsx`, `PlayerDirectory.tsx`, `UltimateDartsCard.tsx` (máx. 3 pines con tooltip), `PlayerDetailModal.tsx` y `/jugadores/[id]`.
- **Estado:** `npx tsc --noEmit` OK (0 errores), documentada **Etapa 5B** (*Asociaciones Regionales Internacionales* con `darderos-mdq` por defecto, aprobación `SUPERADMIN` y rol `ASSOCIATION_ADMIN`), `Agent/CONTEXT.md` `< 8 KB` verificado y sincronizado en rama `dev`.

## [Sesión 76] - 2026-12-20
- **Objetivo:** Replanificación arquitectónica y comercial de `PLAN_LIDERAZGO_MUNDIAL.md` y `CONTEXT.md` (Etapas 4B, 5 y 6).
- **Cambios:** Incorporado en **Etapa 4B** el **Bot Adaptativo de 10 Niveles** (`20–30 AVG` Principiante a `88–105 AVG` PDC Elite, selector rápido de perfil `+`, sonido y motor 2 fases scoring/checkout en `/entrenamiento` y `/anotador`); creada **Etapa 5 de Comercialización** (`FOUNDER_LIFETIME` perpetua gratuita para registrados actuales, `USD 5`/mes o ARS en múltiplos de `$500`, 14 días gratis + 2 meses al 50% OFF, *head* angosto en `/` preservando foco local MDQ/torneos y ruta dedicada `/membresia`); movido Lobby Mundial 1v1 a **Etapa 6**.
- **Estado:** `Agent/CONTEXT.md` `< 8 KB` verificado y sincronizado en rama `dev`.

## [Sesión 75] - 2026-12-20
- **Objetivo:** Hotfix quirúrgico de persistencia de roles (`PLAYER` / `ADMIN` / `SUPERADMIN`) y visibilidad completa de botones de moderación (`Suspender / Baja / Bloquear / Eliminar`) en `/superadmin`, más actualización del alcance de la **Etapa 4** en `PLAN_LIDERAZGO_MUNDIAL.md`.
- **Cambios:** Preservado `role` y `effectiveAvg` oficial en `availablePlayers` + columna derecha fija `sticky right-0` compactada en `src/app/superadmin/page.tsx`; sincronización segura del enum `user_role` en `PATCH /api/jugadores`; propagación de `role` al login en `POST /api/auth`; `cache: 'no-store'` en `fetchRegisteredPlayersFromCloud(true)` (`src/lib/storage.ts`); documentados en Etapa 4 el reemplazo automático del AVG declarado en la 1ª partida oficial, métrica aislada `TRAINING` y filtros (`Liga`, `Nivel`, `País`, `Provincia`, `Localidad`).
- **Estado:** `npx tsc --noEmit` OK (0 errores), `Agent/CONTEXT.md` `< 8 KB` y sincronizado en rama `dev`.

## [Sesión 74] - 2026-12-20
- **Objetivo:** Ejecutar completa la **Etapa 3** de `PLAN_LIDERAZGO_MUNDIAL.md` (Automatización de Dianas en Club `Diana 1..N`, llamado en TV 32" y QR fijo `/torneos/[id]/diana/[numero]`).
- **Cambios:** Creados `src/lib/club-boards.ts` (motor anti-colisión de jugadores para grupos y llaves + auto-cola), endpoint atómico `PATCH` + ETag FNV-1a en `src/app/api/torneos/route.ts`, `ClubBoardsControlPanel.tsx`, `ClubBoardsQrPosterSheet.tsx`, `ClubBoardStationView.tsx` y ruta Next.js 15 `src/app/torneos/[id]/diana/[numero]/page.tsx` (`< 350` líneas, 0 modales); integrado en `TournamentSettingsForm.tsx`, `TournamentManager.tsx`, `MatchDispatcherModal.tsx`, `TournamentBracket.tsx`, `TournamentGroupStage.tsx`, `NakkaTvBracketView.tsx`, `AppShell.tsx` y `llms.txt`.
- **Estado:** `npx tsc --noEmit` OK (0 errores), `Agent/CONTEXT.md` `< 8 KB` y sincronizado en rama `dev`.

## [Sesión 73] - 2026-12-20
- **Objetivo:** Ejecutar completa la **Etapa 2** de `PLAN_LIDERAZGO_MUNDIAL.md` (Centro de Entrenamiento Diario `/entrenamiento` con *Bob's 27*, *Checkout 121*, *Vuelta al Reloj* y 5° ámbito estadístico aislado `TRAINING`).
- **Cambios:** Creados `src/lib/training-storage.ts` (motor aislado `lpld_training_scope_v1`, rachas, PB vs 7d, mapa `D20/D16/D10/D8/Bull` y resumen `< 350B` en `scopedStats.training`), `TrainingProgressPanel.tsx`, `Bobs27Drill.tsx`, `Checkout121Drill.tsx`, `AroundTheClockDrill.tsx`, `TrainingCenter.tsx`, `src/app/entrenamiento/page.tsx` y `TrainingProfileScopeCard.tsx` (todos `< 350` líneas, 0 modales); integrado en `AppSidebar.tsx`, `OnboardingProfileModal.tsx`, `RegisterAndProfile.tsx`, `llms.txt` y `manifest.json` (auto-activado en `sitemap.ts`).
- **Estado:** `npx tsc --noEmit` OK (0 errores) y sincronizado en rama `dev`.

## [Sesión 72] - 2026-12-20
- **Objetivo:** Ejecutar completa la **Etapa 1** de `PLAN_LIDERAZGO_MUNDIAL.md` (Pack SEO + GEO para motores IA, metadatos SSR globales por ruta y base TWA Google Play Store).
- **Cambios:** Creados `src/lib/site-config.ts` (JSON-LD `SoftwareApplication`/`SportsOrganization` + helper SSR/OpenGraph), `src/app/sitemap.ts` (ISR 1h + auto-detección `/entrenamiento` + fichas dinámicas livianas), `public/llms.txt` y `public/.well-known/assetlinks.json`; actualizados `public/robots.txt`, `public/manifest.json` (ícono real `192x192` + screenshots `narrow`/`wide`), `src/app/layout.tsx`, `jugadores/page.tsx`, `reglamento/page.tsx` y `layout.tsx` SSR por segmento (incluyendo `generateMetadata` asíncrono en `/torneos/[id]` y `/jugadores/[id]`).
- **Estado:** `npx tsc --noEmit` OK (0 errores) y JSON TWA validados.

## [Sesión 71] - 2026-12-19
- **Objetivo:** Moderación por email en `/superadmin` (suspender, bloquear, eliminar), QR funcional de celular como cámara de diana + privacidad frente a espectadores, modos *Mesa de Control* y *Vista Espectador* sin login en incógnito, y textos anuales (`x2` presencial, sin puntos PDC) en Liga Nacional.
- **Cambios:** `DELETE`/`PATCH` y `blocked_emails_v1` en `api/jugadores/route.ts`, `api/auth/route.ts` y `superadmin/page.tsx`; creados `companion-camera.ts` y `anotador/camara-movil/page.tsx` integrados con QR real en `WebcamSetupModal.tsx` y `X01Board.tsx`; rutas públicas liberadas en `OnboardingProfileModal.tsx`; creado `TournamentSpectatorLivePanel.tsx` + modo planillero delegado en `TournamentManager.tsx`, `TournamentGroupStage.tsx` y `webrtc-room.ts`; textos anuales sin PDC en `LeagueManager.tsx`, `constants.ts` y `storage.ts`.
- **Estado:** `npx tsc --noEmit` OK (0 errores).

## [Sesión 70] - 2026-12-18
- **Objetivo:** Columna central `DARDOS` (3, 6, 9...), armado dual automático de zonas, *Desafiar a un jugador* en modal dedicado con notificación dirigida, panel Cámara USB/Micrófono en `/perfil` y fix de clic único en `CalmCheckboxRow`.
- **Cambios:** `CalmCheckboxRow` unificado en un único `<button role="checkbox">` sin doble disparo por `<label>`; `ChallengePlayerPanel.tsx` convertido en modal limpio con buscador y lista completa sin recorte `overflow-hidden`; `MatchScoreSheetTable.tsx` con `DARDOS`; `groupSizingMode` en `TournamentSettingsForm.tsx` y `TournamentGroupStage.tsx`; `/api/desafios`, `ChallengeNotificationBanner.tsx` y `OnlineHardwareSettingsPanel.tsx`.
- **Estado:** `npx tsc --noEmit` OK (0 errores).

## [Sesión 69] - 2026-12-18
- **Objetivo:** Restaurar visibilidad de fotos en `/jugadores`, estudio común Darderos MDQ + recorte IA de fondo en navegador, cupo total claro por zonas, dardos de cierre (1/2/3) + tabla a 2 columnas en `/anotador` y retención perpetua de torneos/ligas oficiales.
- **Cambios:** Reparado mapeo `photoUrl` en `server-players.ts`, `api/jugadores/route.ts` y `PlayerDirectory.tsx`; backdrop Darderos MDQ en `UltimateDartsCard.tsx` y `portrait-cutout.ts` en `RegisterAndProfile.tsx`; `Cupo total del torneo` con cálculo por zonas en `TournamentSettingsForm.tsx`; creados `CheckoutDartsPrompt.tsx` y `MatchScoreSheetTable.tsx` integrados en `X01Board.tsx`; retención permanente oficial + tabla `player_match_history` en `storage.ts` y `api/jugadores/route.ts`.
- **Estado:** `npx tsc --noEmit` OK (0 errores).

## [Sesión 68] - 2026-12-18
- **Objetivo:** Reforma Hot/Cold de `Agent/` (< 8 KB) para optimizar quota, kit base *Calm Sport UI* con desplegables simples y múltiples con checkboxes, y desmodalización de Torneos y Jugadores.
- **Cambios:** Creados `Agent/CONTEXT.md` (~5.6 KB), `Agent/archive/*` y `.agents/rules/*`; creado `src/components/ui/CalmSelect.tsx` (`SelectDropdown`, `MultiSelectCheckboxDropdown`, `CalmCheckboxRow`); creado `TournamentSettingsForm.tsx` con revelación progresiva estilo N01; rutas dedicadas `/torneos/nuevo`, `/torneos/[id]`, `/torneos/[id]/configuracion`, `/torneos/[id]/inscripcion` y `/jugadores/[id]`; removidos 5 modales pesados (-871 líneas en `TournamentManager.tsx`) y actualizado `PlayerDirectory.tsx`.
- **Estado:** Validado con TypeScript (`npx tsc --noEmit`) y sincronizado en rama `dev`.

## [Sesión 67] - 2026-11-23
- **Objetivo:** Autoajuste SVG en cartas `UltimateDartsCard`, categoría explícita por AVG, filtro dinámico de países y segmentadores en `/superadmin`.
- **Cambios:** Clamping `textLength` en SVG de cartas; `effectiveCategory` derivado de AVG; estilizado oscuro en `<select>` para Windows Chrome; 5 filtros demográficos en padrón de Superadmin.
- **Estado:** `tsc --noEmit` OK (0 errores).

## [Sesión 66] - 2026-11-21
- **Objetivo:** Refactor motor de llaves estilo N01, Doble Eliminación con Gran Final Reset, consolidación de duplas y gobernanza de torneos.
- **Cambios:** `resolveCompetitorUnits` y `de_gf_2` en `bracket-engine.ts`; ámbitos jerárquicos, PIN de torneo, tokens de inscripción/mesa y co-admins; retiro de bypass sin OTP y 6 archivos muertos.
- **Estado:** `tsc --noEmit` OK (0 errores).

