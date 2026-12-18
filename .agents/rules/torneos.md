---
description: Reglas de negocio, llaves estilo N01, duplas y UX para el módulo de Torneos y Ligas (src/components/torneos y src/app/torneos).
trigger: model_decision
---

# Reglas del Módulo de Torneos y Ligas

- **Fidelidad N01 Darts (`bracket-engine.ts`):**
  - En torneos por parejas (`isDoubles: true`), consolidar siempre las unidades competitivas mediante `resolveCompetitorUnits` antes de dimensionar la potencia de 2 de la llave (evita inflación de Byes).
  - En Doble Eliminación, respetar `grandFinalResetEnabled` (`de_gf_2`) y propagación de `DEAD_BYE` en Losers Bracket.
  - En Fase de Grupos (`ROUND_ROBIN`), los Playoffs usan cruce olímpico (`1ºA vs 2ºB`, `1ºB vs 2ºA`) delegando en `generateSingleElimination`.
- **Gobernanza y Permisos:** Validar siempre Superadmin, `creatorId`, `coAdminIds` y `deskToken` tanto en UI como en `/api/torneos`.
- **UX Sin Modales:** Creación (`/torneos/nuevo`), configuración (`/torneos/[id]/configuracion`), vista (`/torneos/[id]`) e inscripción (`/torneos/[id]/inscripcion`) operan como páginas dedicadas con revelación progresiva estilo N01, nunca en modales gigantes.
