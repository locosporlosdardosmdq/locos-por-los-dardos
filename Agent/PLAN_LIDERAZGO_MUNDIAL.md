# PLAN DE ACTUALIZACIONES: RUMBO AL N° 1 MUNDIAL

> **Uso en nueva sesión (Ahorro de Quota):** Invocar una etapa por sesión (ej.: *"Lee `Agent/CONTEXT.md` y ejecuta la **Etapa 1** de `Agent/PLAN_LIDERAZGO_MUNDIAL.md`"*). Mantener todas las reglas de *Calm Sport UI* (sin modales nuevos, desplegables `CalmSelect`, componentes `< 350` líneas).

---

## ✅ Etapa 1 (Completada) — Visibilidad Global: Pack SEO + GEO (Agentes IA) y Base Google Play (TWA)
- **`src/app/sitemap.ts` y `public/robots.txt`:** Sitemap dinámico de rutas públicas (`/`, `/anotador`, `/torneos`, `/ranking`, `/jugadores`, `/entrenamiento`, `/reglamento`) y declaración `Sitemap:` oficial.
- **`public/llms.txt` + JSON-LD `Schema.org`:** Ficha estructurada `SoftwareApplication` (`SportsApplication`, gratuita, en español) para que Google Modo IA, ChatGPT y Perplexity indexen todas las capacidades reales de la plataforma.
- **Metadatos SSR por ruta:** Títulos y OpenGraph específicos orientados a búsquedas globales en habla hispana (*"Anotador de Dardos Online Gratis 501 y Cricket con Webcam"*, *"Gestor de Torneos y Ligas de Dardos Gratis"*), superando el título puramente localista.
- **Preparación TWA (Google Play Store):** Ajustar `public/manifest.json` (`id`, `categories`, `screenshots`, `orientation`) y dejar plantilla `public/.well-known/assetlinks.json` lista para publicar en Play Store con Bubblewrap/PWABuilder.

---

## ✅ Etapa 2 (Completada) — Centro de Entrenamiento Diario (`/entrenamiento`) + Estadística Motivadora Aislada
- **Ruta dedicada `/entrenamiento` (0 modales):**
  1. **Bob's 27:** Práctica progresiva de dobles (`D1` a `Bull`).
  2. **Checkout 121:** Cierres combinados bajo presión (9 dardos por objetivo, sube +1 al cerrar).
  3. **Vuelta al Reloj (*Around the Clock*):** Secuencia `1..20 + Bull` con conteo total de dardos.
- **5° Ámbito Estadístico 100% Separado (`TRAINING`):**
  - **Aislamiento total:** Jamás mezcla ni altera el AVG ni los cierres de competencia (`INDIVIDUAL`, `LOCAL_LEAGUE`, `NATIONAL_LEAGUE`).
  - **Panel Mínimo de Progreso Motivador:**
    - **Constancia:** Racha actual de días entrenados y sesiones de la semana.
    - **Superación Personal (PB vs. Últimos 7 días):** Mejor marca histórica frente al promedio reciente en cada juego (*ej. "+12% vs tu media de la semana pasada"*).
    - **Mapa Rápido de Dobles Clave:** `% de acierto` específico en los dobles de cierre más usados (`D20`, `D16`, `D10`, `D8`, `Bull`) destacando *"Tu doble más firme"* y *"Doble a reforzar hoy"*.

---

## ✅ Etapa 3 (Completada) — Automatización de Dianas en Club (*Estilo DartConnect*)
- **Gestión de Pistas (`Diana 1 .. Diana N`):** Configurar número de dianas físicas disponibles en el torneo presencial.
- **Asignación Automática de Cruces y Llamado en TV 32":** Asignar automáticamente (o en 1 clic desde Mesa de Control) el próximo cruce libre a una diana desocupada y destacarlo en `NakkaTvBracketView` (*"En Diana 2: Jugador A vs Jugador B"*).
- **QR Fijo por Diana (`/torneos/[id]/diana/[numero]`):** Ruta directa para pegar un QR al lado de cada tablero del club; al escanearlo o abrirlo en la tablet de esa pista, carga automáticamente el partido asignado a esa diana.

---

## Etapa 4A — Ranking Escalable, AVG Oficial Automático & Sistema de Insignias de Jugador
- **AVG Oficial Automático desde la 1ª Partida + Métrica de Entrenamiento Visible:**
  - Al disputar la **1ª partida oficial**, el `overallAvg` real reemplaza automáticamente al AVG declarado al registrarse en todas las vistas (Ranking, Directorio, Perfil y Superadmin) y recalcula el nivel/categoría oficial en DB.
  - Sincronizar resumen liviano del ámbito `TRAINING` al perfil y exponer columna diferenciada de **Entrenamiento / Práctica** en la tabla general de jugadores (100% aislada del ordenamiento de `AVG 501 Oficial`).
- **Filtros Escalables en Tabla de Jugadores / Ranking (`CalmSelect`):** Filtrado combinado por **Liga disputada** (preparado para divisiones por nivel: Profesional, Intermedio, Principiante), **Nivel de juego**, **País**, **Provincia/Estado** y **Localidad**, más extracción modular del padrón `/superadmin` (`< 350` líneas).
- **Sistema de Insignias, Récords y Distinciones (`src/lib/player-badges.ts` + `PlayerBadgesShowcase.tsx` `< 350` líneas):**
  - **Récords de Juego (Líderes de la App):**
    1. **Rey de 180s (App)** y **Rey de 180s Oficiales** (exclusivo torneos y ligas).
    2. **Máquina de 100+ (`Ton+`):** Más rondas de 3 dardos con $\ge 100$ puntos (`100+` + `140+` + `180s`).
    3. **Cierre Relámpago (Leg y Set):** Menor cantidad de dardos para cerrar un **Leg** (validado en `501 DO`, `bestLegDarts`) y un **Set** (`bestSetDarts` nuevo en `PlayerStats`).
  - **Distinciones Oficiales:** **Último Campeón Nacional** (insignia dorada transferible), **Cantidad de Torneos Ganados** y **Podios / Puestos en Competencias Oficiales** (`1° / 2° / 3°`).
  - **Visualización Calm Sport UI:** Máximo 2–3 pines metálicos sobrios con tooltip en el frente de `UltimateDartsCard` (sin saturar la foto) + vitrina completa en el detalle `/jugadores/[id]` y en `/ranking`.

---

## Etapa 4B — Anotador Offline-First (Resiliencia en Clubes) + Multilenguaje (`ES / EN / PT`)
- **Cola de Sincronización Offline (`Offline Sync Queue`):** Permitir jugar, cerrar legs y terminar partidas en `/anotador` y torneos presenciales (`/torneos/[id]/diana/[numero]`) aunque caiga el Wi-Fi del salón, encolando resultados localmente con idempotencia y sincronizando con Supabase al recuperar conexión + desmodalización pendiente de `MatchGameSettings.tsx`.
- **Internacionalización Liviana (`ES`, `EN`, `PT-BR`):** Diccionario compacto para interfaz principal, anotador y torneos, abriendo el mercado de Brasil, EE. UU. y Europa.

---

## Etapa 5 (Cierre de Fase) — Lobby Mundial Abierto 1v1 en Vivo
- **Sala Pública Global en `/anotador`:** Lista en tiempo real de jugadores buscando partida inmediata (*"Rango AVG 45–55 • 501 DO • Cámara activa"*), filtro rápido con `SelectDropdown` y conexión 1v1 en un clic sin requerir código previo ni conocer al rival.
