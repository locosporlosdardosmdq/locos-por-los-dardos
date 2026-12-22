import { AroundClockMode, AroundClockSegment, TrainingGameId } from './training-storage';

export type RoutineBlockTone = 'WARMUP' | 'SCORING' | 'DOUBLES' | 'CLOSE';

export interface RoutineDrillPreset {
  game: TrainingGameId;
  aroundClockSegment?: AroundClockSegment;
  aroundClockMode?: AroundClockMode;
  scoringTarget?: string;
  scoringDarts?: number;
  catch40Mode?: 'CLASSIC_61_100' | 'ROUTINE_RANDOM_15' | 'FIRST_HALF' | 'SECOND_HALF';
  checkout121Rounds?: number;
  botBestOfLegs?: number;
}

export interface RoutineBlockItem {
  id: string;
  slotLabel: string;
  minutes: number;
  title: string;
  subtitle: string;
  tone: RoutineBlockTone;
  howToPlay: string;
  metricLabel: string;
  preset?: RoutineDrillPreset;
  timerMinutes?: number;
}

export interface RoutineDayPlan {
  dayIndex: number; // 0=Dom, 1=Lun .. 6=Sáb (JS getDay)
  order: number; // 1=Lun .. 7=Dom
  dayName: string;
  totalMinutes: number;
  isRestDay?: boolean;
  blocks: [RoutineBlockItem, RoutineBlockItem, RoutineBlockItem, RoutineBlockItem];
}

export const ROUTINE_WEEK_PLANS: RoutineDayPlan[] = [
  {
    dayIndex: 1,
    order: 1,
    dayName: 'Lunes',
    totalMinutes: 45,
    blocks: [
      {
        id: 'mon-1',
        slotLabel: 'Calent. (10m)',
        minutes: 10,
        title: 'Agrupación + Reloj simples',
        subtitle: 'Memoria muscular + 1 al 20 y Bull',
        tone: 'WARMUP',
        howToPlay: '5 min tirando el 2° y 3° dardo pegados al 1° sin mirar puntaje, seguido de una Vuelta al Reloj en simples.',
        metricLabel: 'Dardos totales en el reloj',
        preset: { game: 'AROUND_CLOCK', aroundClockSegment: 'SINGLES', aroundClockMode: 'UNTIL_HIT' },
      },
      {
        id: 'mon-2',
        slotLabel: 'Bloque 1 (15m)',
        minutes: 15,
        title: '100 dardos al 20',
        subtitle: 'Medir consistencia de scoring',
        tone: 'SCORING',
        howToPlay: 'Tirá 100 dardos al segmento del 20 (33 visitas + 1 dardo). Simple = 1 pt, Doble = 2 pts, Triple = 3 pts.',
        metricLabel: 'Puntaje total (PB oficial)',
        preset: { game: 'SCORING_TARGET', scoringTarget: '20', scoringDarts: 100 },
      },
      {
        id: 'mon-3',
        slotLabel: 'Bloque 2 (15m)',
        minutes: 15,
        title: "Bob's 27 (dobles)",
        subtitle: 'Dobles bajo presión real',
        tone: 'DOUBLES',
        howToPlay: 'Iniciás con 27 pts (D1 a Bull). Cada acierto suma el valor del doble; errar los 3 lo resta.',
        metricLabel: 'Puntaje final acumulado',
        preset: { game: 'BOBS_27' },
      },
      {
        id: 'mon-4',
        slotLabel: 'Cierre (5m)',
        minutes: 5,
        title: '501 vs Bot (1 leg)',
        subtitle: '1 leg tranquilo de cierre',
        tone: 'CLOSE',
        howToPlay: 'Jugá 1 leg limpio contra el Bot Adaptativo aplicando ritmo constante y cierre positivo.',
        metricLabel: 'AVG 3 dardos y % Dobles',
        preset: { game: 'ADAPTIVE_BOT', botBestOfLegs: 1 },
      },
    ],
  },
  {
    dayIndex: 2,
    order: 2,
    dayName: 'Martes',
    totalMinutes: 45,
    blocks: [
      {
        id: 'tue-1',
        slotLabel: 'Calent. (10m)',
        minutes: 10,
        title: 'Agrupación + Bull',
        subtitle: 'Soltar brazo y centro de diana',
        tone: 'WARMUP',
        howToPlay: '5 min de agrupación libre y 30 dardos directos al Bull (25 = 1 pt, D-Bull 50 = 2 pts).',
        metricLabel: 'Aciertos en Bull / 30 dardos',
        preset: { game: 'SCORING_TARGET', scoringTarget: 'BULL', scoringDarts: 30 },
      },
      {
        id: 'tue-2',
        slotLabel: 'Bloque 1 (15m)',
        minutes: 15,
        title: 'Reloj en Dobles',
        subtitle: 'D1 a D20 + Bull hasta acertar',
        tone: 'DOUBLES',
        howToPlay: 'Recorré del D1 al D20 y Bull en orden. No avanzás al siguiente doble hasta embocar el actual.',
        metricLabel: 'Dardos totales empleados',
        preset: { game: 'AROUND_CLOCK', aroundClockSegment: 'DOUBLES', aroundClockMode: 'UNTIL_HIT' },
      },
      {
        id: 'tue-3',
        slotLabel: 'Bloque 2 (15m)',
        minutes: 15,
        title: 'Juego del 121',
        subtitle: '9 dardos por cierre',
        tone: 'DOUBLES',
        howToPlay: 'Tenés 9 dardos para cerrar 121. Si cerrás subís +1 (122...); si fallás bajás un número hasta 121.',
        metricLabel: 'Número máximo cerrado',
        preset: { game: 'CHECKOUT_121', checkout121Rounds: 10 },
      },
      {
        id: 'tue-4',
        slotLabel: 'Cierre (5m)',
        minutes: 5,
        title: 'Dobles favoritos',
        subtitle: 'D20, D16, D10, D8 y Bull',
        tone: 'DOUBLES',
        howToPlay: '3 dardos por objetivo sobre tus dobles principales para terminar la sesión con confianza.',
        metricLabel: 'Aciertos sobre 15 dardos',
        preset: { game: 'AROUND_CLOCK', aroundClockSegment: 'FAVORITE_DOUBLES', aroundClockMode: 'THREE_DARTS_PER_TARGET' },
      },
    ],
  },
  {
    dayIndex: 3,
    order: 3,
    dayName: 'Miércoles',
    totalMinutes: 45,
    blocks: [
      {
        id: 'wed-1',
        slotLabel: 'Calent. (10m)',
        minutes: 10,
        title: 'Reloj simples',
        subtitle: '1 a 20 + Bull fluido',
        tone: 'WARMUP',
        howToPlay: 'Del 1 al 20 en orden cerrando en Bull. Pasás de número apenas acertás el simple correspondiente.',
        metricLabel: 'Cantidad de dardos',
        preset: { game: 'AROUND_CLOCK', aroundClockSegment: 'SINGLES', aroundClockMode: 'UNTIL_HIT' },
      },
      {
        id: 'wed-2',
        slotLabel: 'Bloque 1 (15m)',
        minutes: 15,
        title: '501 vs Bot (mejor de 5)',
        subtitle: 'Ritmo real de partido',
        tone: 'SCORING',
        howToPlay: 'Jugá al mejor de 5 legs contra un nivel de Bot apenas por encima de tu promedio actual.',
        metricLabel: 'Promedio 3 dardos y % Dobles',
        preset: { game: 'ADAPTIVE_BOT', botBestOfLegs: 5 },
      },
      {
        id: 'wed-3',
        slotLabel: 'Bloque 2 (15m)',
        minutes: 15,
        title: 'Checkouts 61 a 100',
        subtitle: 'Catch 40 / Rutas en 1–2 visitas',
        tone: 'DOUBLES',
        howToPlay: 'Practicá rutas de cierre entre 61 y 100 puntos (modo aleatorio 15 cierres o Catch 40 completo).',
        metricLabel: 'Puntos Catch 40 / % cierres',
        preset: { game: 'CATCH_40', catch40Mode: 'ROUTINE_RANDOM_15' },
      },
      {
        id: 'wed-4',
        slotLabel: 'Cierre (5m)',
        minutes: 5,
        title: 'Tiradas al Bull',
        subtitle: 'Precisión central (30 dardos)',
        tone: 'WARMUP',
        howToPlay: 'Serie corta de 30 dardos buscando centro (25 y Bull 50) con respiración controlada.',
        metricLabel: 'Puntos en 30 dardos al Bull',
        preset: { game: 'SCORING_TARGET', scoringTarget: 'BULL', scoringDarts: 30 },
      },
    ],
  },
  {
    dayIndex: 4,
    order: 4,
    dayName: 'Jueves',
    totalMinutes: 45,
    blocks: [
      {
        id: 'thu-1',
        slotLabel: 'Calent. (10m)',
        minutes: 10,
        title: 'Agrupación libre',
        subtitle: 'Soltar el brazo sin mirar puntos',
        tone: 'WARMUP',
        howToPlay: 'Tirá el 1° dardo a zona cómoda y buscá pegar los otros 2 contra su pluma/barril.',
        metricLabel: 'Sensación de brazo suelto',
        timerMinutes: 10,
      },
      {
        id: 'thu-2',
        slotLabel: 'Bloque 1 (15m)',
        minutes: 15,
        title: 'T20 y T19 alternados',
        subtitle: '2 al T20 + 1 al T19 (Cover shots)',
        tone: 'SCORING',
        howToPlay: 'En cada visita tirá los primeros 2 dardos al 20 y bajá el 3° al 19 simulando bloqueo.',
        metricLabel: 'Puntos y visitas altas (99 dardos)',
        preset: { game: 'SCORING_TARGET', scoringTarget: 'ALT_20_19', scoringDarts: 99 },
      },
      {
        id: 'thu-3',
        slotLabel: 'Bloque 2 (15m)',
        minutes: 15,
        title: "Bob's 27 (dobles)",
        subtitle: 'Segunda medición semanal',
        tone: 'DOUBLES',
        howToPlay: 'Buscá superar tu marca del lunes manteniendo exactamente la misma rutina pre-tiro.',
        metricLabel: 'Puntaje final Bob’s 27',
        preset: { game: 'BOBS_27' },
      },
      {
        id: 'thu-4',
        slotLabel: 'Cierre (5m)',
        minutes: 5,
        title: 'Juego del 121',
        subtitle: 'Serie rápida de 5 intentos',
        tone: 'DOUBLES',
        howToPlay: '5 objetivos rápidos desde 121 para afianzar matemática de cierre bajo reloj.',
        metricLabel: 'Mayor cierre en 5 rondas',
        preset: { game: 'CHECKOUT_121', checkout121Rounds: 5 },
      },
    ],
  },
  {
    dayIndex: 5,
    order: 5,
    dayName: 'Viernes',
    totalMinutes: 45,
    blocks: [
      {
        id: 'fri-1',
        slotLabel: 'Calent. (10m)',
        minutes: 10,
        title: 'Reloj simples',
        subtitle: 'Coordinación 1 al 20 + Bull',
        tone: 'WARMUP',
        howToPlay: 'Recorrido fluido de 1 a 20 y Bull buscando soltura antes del bloque de checkouts.',
        metricLabel: 'Dardos empleados',
        preset: { game: 'AROUND_CLOCK', aroundClockSegment: 'SINGLES', aroundClockMode: 'UNTIL_HIT' },
      },
      {
        id: 'fri-2',
        slotLabel: 'Bloque 1 (15m)',
        minutes: 15,
        title: 'Juego del 121',
        subtitle: 'Ritmo y matemática rápida',
        tone: 'DOUBLES',
        howToPlay: 'Serie completa de 10 objetivos desde 121 con 9 dardos por intento.',
        metricLabel: 'Número máximo cerrado',
        preset: { game: 'CHECKOUT_121', checkout121Rounds: 10 },
      },
      {
        id: 'fri-3',
        slotLabel: 'Bloque 2 (15m)',
        minutes: 15,
        title: 'Dobles difíciles (D1 a D14)',
        subtitle: 'Seguridad fuera de zona cómoda',
        tone: 'DOUBLES',
        howToPlay: 'Enfoque exclusivo en dobles impares y menos usados (D1, D3, D5, D7, D9, D11, D13, D14).',
        metricLabel: 'Dardos / Aciertos en D1–D14',
        preset: { game: 'AROUND_CLOCK', aroundClockSegment: 'HARD_DOUBLES', aroundClockMode: 'THREE_DARTS_AT_LEAST_ONCE' },
      },
      {
        id: 'fri-4',
        slotLabel: 'Cierre (5m)',
        minutes: 5,
        title: '501 vs Bot (1 leg)',
        subtitle: 'Cierre positivo de semana hábil',
        tone: 'CLOSE',
        howToPlay: '1 leg tranquilo priorizando ritmo parejo y buena sensación de suelta.',
        metricLabel: 'AVG del leg',
        preset: { game: 'ADAPTIVE_BOT', botBestOfLegs: 1 },
      },
    ],
  },
  {
    dayIndex: 6,
    order: 6,
    dayName: 'Sábado',
    totalMinutes: 45,
    blocks: [
      {
        id: 'sat-1',
        slotLabel: 'Calent. (10m)',
        minutes: 10,
        title: 'Calentamiento tipo torneo',
        subtitle: 'Agrupación + T20 + D20/D16/D8',
        tone: 'WARMUP',
        howToPlay: 'Si hoy jugás torneo real, hacé solo 15 min suaves y cortá para llegar fresco a la competencia.',
        metricLabel: '10 min pre-competencia',
        timerMinutes: 10,
      },
      {
        id: 'sat-2',
        slotLabel: 'Bloque 1 (15m)',
        minutes: 15,
        title: '501 vs Bot (mejor de 7)',
        subtitle: 'Partido largo de simulación',
        tone: 'SCORING',
        howToPlay: 'Simulación de cruce oficial al mejor de 7 legs sosteniendo concentración.',
        metricLabel: 'AVG 3 dardos y % Dobles',
        preset: { game: 'ADAPTIVE_BOT', botBestOfLegs: 7 },
      },
      {
        id: 'sat-3',
        slotLabel: 'Bloque 2 (15m)',
        minutes: 15,
        title: 'Highscore / 501 libre',
        subtitle: '7 o 10 rondas a máximo puntaje',
        tone: 'SCORING',
        howToPlay: 'Medí tu techo de puntuación en Highscore (7 rondas) o partido libre sin presión.',
        metricLabel: 'Puntaje total Highscore',
        preset: { game: 'HIGHSCORE' },
      },
      {
        id: 'sat-4',
        slotLabel: 'Cierre (5m)',
        minutes: 5,
        title: 'Anotar métricas',
        subtitle: 'Guardar semana en Registro 12 sem.',
        tone: 'CLOSE',
        howToPlay: 'Consolidá tus mejores marcas de la semana en la planilla de ciclo de 12 semanas abajo.',
        metricLabel: 'Semana registrada',
        timerMinutes: 5,
      },
    ],
  },
  {
    dayIndex: 0,
    order: 7,
    dayName: 'Domingo',
    totalMinutes: 0,
    isRestDay: true,
    blocks: [
      {
        id: 'sun-1',
        slotLabel: 'Calent.',
        minutes: 0,
        title: 'Descanso',
        subtitle: 'Recuperación articular y muscular',
        tone: 'CLOSE',
        howToPlay: 'Día libre de tiros para evitar fatiga de codo y hombro.',
        metricLabel: 'Recuperación',
      },
      {
        id: 'sun-2',
        slotLabel: 'Bloque 1',
        minutes: 0,
        title: 'Descanso',
        subtitle: 'Sin carga de volumen',
        tone: 'CLOSE',
        howToPlay: 'Descanso activo.',
        metricLabel: 'Recuperación',
      },
      {
        id: 'sun-3',
        slotLabel: 'Bloque 2',
        minutes: 0,
        title: 'Descanso',
        subtitle: 'Sin carga de dobles',
        tone: 'CLOSE',
        howToPlay: 'Descanso activo.',
        metricLabel: 'Recuperación',
      },
      {
        id: 'sun-4',
        slotLabel: 'Cierre',
        minutes: 0,
        title: 'Revisar promedios',
        subtitle: 'Fijar doble foco de la próxima semana',
        tone: 'CLOSE',
        howToPlay: 'Revisá tu Mapa de Dobles Clave y elegí un objetivo técnico simple para el lunes.',
        metricLabel: 'Objetivo semanal definido',
      },
    ],
  },
];

export const MENTAL_KEYS_AND_RULES = [
  {
    title: '1. Rutina pre-tiro idéntica',
    desc: 'Apoyá el pie en el oche, acomodá los dardos en la mano no hábil, respirá corto y tirá siempre con el mismo ritmo.',
  },
  {
    title: '2. Objetivo microscópico',
    desc: 'No apuntes "al Triple 20": apuntá a un alambre, una fibra del sisal o la pluma de tu primer dardo.',
  },
  {
    title: '3. Regla del Reset',
    desc: 'Si el 1° dardo se va al 1 o al 5, no tires apurado por bronca. Frená un segundo, respirá y tirá los otros dos como visita nueva.',
  },
  {
    title: '4. Respiración y Regla de la Fatiga',
    desc: 'Soltá aire suave al lanzar. Si el codo cae o los dardos quedan cortos por cansancio, cortá la sesión: tirar fatigado fija mala técnica.',
  },
  {
    title: '5. Cierre positivo y Día de Torneo',
    desc: 'Nunca guardes los dardos frustrado: cerrá con un par de dobles cómodos. En sábado de torneo, cambiá la rutina por 15 min suaves.',
  },
];
