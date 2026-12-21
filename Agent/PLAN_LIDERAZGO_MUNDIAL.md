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

## ✅ Etapa 4A (Completada) — Ranking Escalable, AVG Oficial Automático & Sistema de Insignias de Jugador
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

## ✅ Etapa 4B (Completada) — Bot Adaptativo (10 Niveles) en Entrenamiento, Anotador Offline-First & Multilenguaje (`ES / EN / PT`)
- **Entrenamiento vs Bot Adaptativo (`src/lib/adaptive-bot.ts` + pestaña inline en `/entrenamiento` y `/anotador`):**
  - **Selector `CalmSelect` de 10 Niveles Progresivos:** `Nivel 1 — Principiante (20–30 AVG)`, `Nivel 2 — Amateur (30–40)`, `Nivel 3 — Club (40–50)`, `Nivel 4 — Intermedio (50–60)`, `Nivel 5 — Competitivo (60–70)`, `Nivel 6 — Avanzado (70–75)`, `Nivel 7 — Liga A (75–79)`, `Nivel 8 — Semi-Pro (80–85)`, `Nivel 9 — Pro (85–88)` y `Nivel 10 — PDC Elite (88–105 AVG)`.
  - **UX Directa estilo Training Card (0 modales):** Selección/alta rápida de perfil con botón `+`, control de sonido integrado, lanzamiento directo `¡Entrenar Ahora!` en 501/301 y simulación realista en 2 fases (dispersión de *scoring* + % real de *checkout* por nivel, con ajuste adaptativo leg a leg).
  - **Aislamiento Estadístico:** 100% separado de métricas humanas oficiales (`BOT` / `TRAINING`), sumando a la racha diaria y registrando *"Máximo Nivel de Bot Vencido"* en `/entrenamiento`, unificado con la desmodalización de `MatchGameSettings.tsx`.
- **Cola de Sincronización Offline (`Offline Sync Queue`):** Permitir jugar, cerrar legs y terminar partidas en `/anotador` y torneos presenciales (`/torneos/[id]/diana/[numero]`) aunque caiga el Wi-Fi del salón, encolando resultados localmente con idempotencia y sincronizando con Supabase al recuperar conexión.
- **Internacionalización Liviana (`ES`, `EN`, `PT-BR`):** Diccionario compacto para interfaz principal, anotador y torneos, abriendo el mercado de Brasil, EE. UU. y Europa.

---

## ✅ Etapa 5A (Completada) — Comercialización, Membresía Fundadores & Suscripción (`/membresia`)
- **Reglas de Negocio y Fidelización de Comunidad:**
  - **Jugadores Fundadores (Registrados hasta el corte oficial):** Membresía perpetua 100% gratuita (`FOUNDER_LIFETIME` auditable en DB y gestionable desde `/superadmin`).
  - **Nuevos Jugadores:** **14 días de prueba gratuita** completa + **primeros 2 meses al 50% OFF**, pasando luego a **USD 5 / mes** (o equivalente en ARS redondeado automáticamente a **múltiplos de `$500`**, ej. `$8.500 ARS` tarifa plena / múltiple de `$500` en promo, con tipo de cambio configurable en `/superadmin`).
  - **Paywall Suave Pro-Torneos:** Nunca bloquear la carga de partidos ni participación en dianas de un torneo presencial del club (`ClubBoardStationView`), reservando la licencia activa para perfil oficial con carta/insignias/historial cloud, Centro de Entrenamiento + Bot 10 niveles, salas online 1v1 con cámara y gestión/inscripción online.
- **Presentación No Invasiva en Landing (`/`) + Ruta Dedicada (`/membresia`):**
  - **Intacta la identidad de `/`:** La portada principal mantiene el 100% de su foco actual en la movida local de **Mar del Plata** y los torneos en desarrollo.
  - **Top Strip Angosto en `/`:** Únicamente una barra superior compacta de 1 línea (*Calm Sport UI*) anunciando licencia, beneficio fundador/prueba de 14 días y CTA de registro + enlace a detalles.
  - **Página dedicada `/membresia` (0 modales):** Desglose claro de beneficios, prueba de 14 días, promo 2 meses al 50%, precio USD / ARS (múltiplos de `$500`), integración Mercado Pago (ARS) + preparación pasarela USD internacional y actualización coherente de `Schema.org` / `llms.txt`.

---

## ✅ Etapa 5B (Completada) — Asociaciones Regionales Internacionales & Sedes Federadas (`/a/[slug]`, `/asociacion/solicitar`)
- **Tenant Fundador Intacto (`darderos-mdq` por defecto):**
  - Todo visitante sin sesión y todo jugador de Mar del Plata / Argentina conserva **100% intacta** la identidad actual: **Asociación de Dardos Mar del Plata**, sede **Sociedad de Fomento**, escudo Darderos MDQ (+25%), organigrama MDQ/Argentina, CBU/Alias local y cartelera de torneos en `/`.
- **Alta con Aprobación de `SUPERADMIN` y Rol `ASSOCIATION_ADMIN`:**
  - **Solicitud sin modales (`/asociacion/solicitar`):** Referentes de clubes/asociaciones (ej. Brasil, Chile, España o provincias) postulan su entidad (Nombre, `slug`, País/Ciudad, Sede física, Escudo y Responsable), quedando en estado `PENDING_APPROVAL` (invisible al público).
  - **Validación en `/superadmin`:** Pestaña *"Asociaciones Regionales"* donde `SUPERADMIN` (`marianodeux@gmail.com`) aprueba/suspende asociaciones y designa o cambia a su **Administrador General (`ASSOCIATION_ADMIN`)**.
  - **Permisos Acotados (RBAC estricto por `associationId`):** Cada `ASSOCIATION_ADMIN` solo puede editar la ficha institucional de **su asociación** (sede física, organigrama propio, datos locales de inscripción a torneos como PIX/IBAN separados de la suscripción de la plataforma) y **crear/administrar Ligas Locales (`LOCAL_LEAGUE`) y Torneos** de su asociación. Jamás puede tocar datos de `darderos-mdq` ni de otras asociaciones.
- **Ingreso Personalizado (`/a/[slug]`), Menú Dinámico y Blindaje del Ranking Nacional:**
  - **Acceso regional `/a/[slug]` + Portada `/` inteligente:** El link compartible `/a/liga-paulista` preselecciona idioma (`PT-BR`/`EN`/`ES`) y vincula `primaryAssociationId` al registrarse. Para visitantes y Argentina, `/` muestra siempre Darderos MDQ + Sociedad de Fomento; para jugadores logueados de una asociación externa aprobada, `/` prioriza en cartelera los torneos activos de su asociación y el menú lateral (`AppSidebar` + `/asociacion`) muestra el nombre, escudo y sede de su asociación en lugar de *"MDQ & Argentina"*.
  - **Blindaje del Circuito Nacional Argentino:** Las asociaciones regionales solo crean `LOCAL_LEAGUE` acotadas a su `associationId`. El ámbito `NATIONAL_LEAGUE` queda aislado por `countryCode` y reservado exclusivamente a habilitación de `SUPERADMIN`, impidiendo mezclar puntos externos con el Ranking Nacional Argentino.

---

## Etapa 6 (Cierre de Fase) — Lobby Mundial Abierto 1v1 en Vivo
- **Sala Pública Global en `/anotador`:** Lista en tiempo real de jugadores buscando partida inmediata (*"Rango AVG 45–55 • 501 DO • Cámara activa"*), filtro rápido con `SelectDropdown` y conexión 1v1 en un clic sin requerir código previo ni conocer al rival.

---

## Pendientes de Revisión Posterior (Backlog No Urgente)
- **Traducción Integral i18n (`EN` / `PT-BR`) en Vistas Internas:** Actualmente el selector de idioma traduce navegación lateral y etiquetas clave; extender progresivamente el diccionario a textos internos completos de páginas secundarias cuando se expanda el tráfico internacional.
