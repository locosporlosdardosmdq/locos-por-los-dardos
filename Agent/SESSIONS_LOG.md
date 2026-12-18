# Registro Compacto de Sesiones (Máx. 8-10 líneas por sesión)
> Historial completo de Sesiones 01 a 67 archivado en `Agent/archive/SESSIONS_01_67.md`.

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
