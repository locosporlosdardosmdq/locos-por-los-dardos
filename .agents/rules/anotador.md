---
description: Reglas ergonómicas, WebRTC, audio y persistencia de estadísticas para el Anotador en Vivo (src/components/anotador y src/lib/webrtc-room.ts).
trigger: model_decision
---

# Reglas del Módulo Anotador y Salas Online

- **Ergonomía Táctil en el Oche:** `X01Board.tsx` y `CricketBoard.tsx` mantienen botones táctiles directos de 1 clic (prohibido meter desplegables durante el tiro activo).
- **Auto-Guardado Idempotente:** Al cantar *Game Shot*, `finishMatch` limpia `ActiveMatchSession` y auto-guarda inmediatamente con firma canónica (`computeCanonicalMatchSignature`) y cronometraje (`durationSeconds`, `avgMinutesPerLeg`).
- **Separación de Estadísticas:** Nunca mezclar métricas de `BOT` con `INDIVIDUAL`, `LOCAL_LEAGUE`/`STANDALONE_TOURNAMENT` o `NATIONAL_LEAGUE` (Online `1x`, Presencial Oficial `2x`).
- **WebRTC:** Mantener límites de bitrate (`500 kbps` video / `40 kbps` audio Opus, `maintain-framerate`) y limpieza `{ type: 'LEAVE' }` al desmontar hardware.
