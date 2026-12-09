# NotePlaid

> Notas, reuniones e ideas en un solo lugar, con inteligencia artificial que trabaja con lo que escribes, grabas o piensas.

NotePlaid es una aplicación móvil de notas hecha con Expo y React Native. Además de guardar notas, incluye un **modo IA** que transcribe reuniones, resuelve ejercicios de matemáticas, arma sesiones de estudio, convierte tu material en un pódcast y ayuda a desarrollar ideas. La app está en español e inglés.

**Integrantes:** Pablo Abril y Axel Sarmiento.

---

## Índice

- [Problema social](#problema-social)
- [Solución](#solución)
- [Módulos y funcionalidades](#módulos-y-funcionalidades)
- [Estado del proyecto](#estado-del-proyecto)
- [Arquitectura](#arquitectura)
- [Tecnologías](#tecnologías)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Puesta en marcha](#puesta-en-marcha)
- [Variables de entorno](#variables-de-entorno)
- [Scripts](#scripts)
- [Pruebas](#pruebas)
- [Privacidad y datos](#privacidad-y-datos)
- [Historial de cambios reciente](#historial-de-cambios-reciente)
- [Licencia](#licencia)

---

## Problema social

Estudiar y trabajar generan mucha información dispersa: apuntes de clase, reuniones, ejercicios en papel, ideas sueltas y material de lectura. Las personas suelen guardarla en varias apps distintas, o no guardarla, y pierden tiempo buscándola cuando la necesitan. Además:

- **Material difícil de aprovechar:** resumir una clase larga, preparar un examen o entender un ejercicio de matemáticas exige tiempo y atención que no siempre se tienen.
- **Ideas que se pierden:** una idea que aparece en mitad del día rara vez llega a desarrollarse porque no hay quien la discuta contigo.
- **Barreras de idioma y de acceso:** muchas herramientas de estudio están solo en inglés y dependen de conexiones o cuentas que no todos pueden pagar.

> Esta descripción del problema es la base del proyecto. Conviene validarla con usuarios reales antes de presentarla como resultado de una investigación.

## Solución

NotePlaid reúne en una sola app lo que normalmente va en varias:

1. **Notas** organizadas por categorías, calendario y recordatorios, guardadas en el propio dispositivo.
2. **Captura** de lo que pasa en el día: texto, listas, dibujos, fotos, PDF, Word, reuniones grabadas y dictado por voz.
3. **IA como apoyo**, no como sustituto: la IA resume, pregunta, explica y amplía, pero no reescribe tus ideas ni inventa datos de tus reuniones.
4. **Conexión entre funciones:** una nota, una reunión o una idea puede convertirse en material para un pódcast o una sesión de estudio.

## Módulos y funcionalidades

Estado de cada módulo a la fecha de este README. ✅ = completado, 🟡 = funciona con limitaciones conocidas, ⬜ = pendiente.

### 1. Notas

| Funcionalidad | Estado |
| --- | --- |
| Notas de texto y listas de tareas | ✅ |
| Colores y categorías | ✅ |
| Historial de versiones por nota | ✅ |
| Papelera con restauración | ✅ |
| Plantillas de nota | ✅ |
| Búsqueda avanzada y filtros | ✅ |
| Vista de calendario semanal y mensual | ✅ |
| Adjuntos: imágenes, PDF, Word y texto | ✅ |
| Dibujo a mano alzada | ✅ |
| Ilustraciones generadas con IA dentro de la nota | ✅ |
| Exportación a Markdown y PDF | ✅ |
| Recordatorios con notificaciones locales | ✅ |

### 2. Modo IA: reuniones

| Funcionalidad | Estado |
| --- | --- |
| Grabación de reuniones por trozos, con ondas de sonido en directo | ✅ |
| Transcripción con NVIDIA Parakeet (HTTP, con gRPC como alternativa) | ✅ |
| Limpieza de muletillas de la transcripción sin perder datos | ✅ |
| Preguntas a la IA sobre una reunión concreta | ✅ |
| Artefactos: resumen, test, infografía y presentación | ✅ |
| Grabación en Android | 🟡 Requiere un conversor de audio en el servidor antes de subir los trozos |

### 3. Modo IA: matemáticas

| Funcionalidad | Estado |
| --- | --- |
| Resolución de ejercicios paso a paso | ✅ |
| Gráficas de funciones con puntos no definidos y asíntotas | ✅ |
| Lectura de ejercicios desde una foto | ✅ |

### 4. Modo IA: estudio

| Funcionalidad | Estado |
| --- | --- |
| Plan de estudio a partir de tu material (temas, archivos, notas y reuniones) | ✅ |
| Temporizador Pomodoro con notificación al final de cada fase | ✅ |
| Descansos cortos y largos | ✅ |
| Examen final y análisis de resultados | ✅ |
| Pódcast corto por bloque de estudio | ✅ |

### 5. Modo IA: pódcast

| Funcionalidad | Estado |
| --- | --- |
| Guion a dos voces generado por IA | ✅ |
| Lectura con las voces del dispositivo, con dos tonos distintos | ✅ |
| Fuentes: temas, archivos, notas, reuniones e ideas | ✅ |
| Duración corta, media o larga | ✅ |

### 6. Modo IA: ideas

| Funcionalidad | Estado |
| --- | --- |
| Análisis de una idea: puntos fuertes, débiles, preguntas y mejoras | ✅ |
| Chat de seguimiento sobre la idea | ✅ |
| Dictado por voz y lectura de respuestas en voz alta | ✅ |
| Nota → idea, idea → nota y reunión → idea | ✅ |

### 7. Base de la app

| Funcionalidad | Estado |
| --- | --- |
| Navegación con menú lateral y pestañas (Notas, IA, Recordatorios) | ✅ |
| Español e inglés, con detección del idioma del dispositivo | ✅ |
| Tema claro y oscuro | ✅ |
| Diseño adaptable a móvil, móvil grande y tableta | ✅ |
| Servidor que protege la clave de NVIDIA (la clave nunca llega a la app) | ✅ |

## Estado del proyecto

- **Versión:** 1.0.0 (en desarrollo).
- **Pruebas:** 10 pruebas unitarias en `tests/` y una prueba de extremo a extremo para Ideas.
- **Pendiente:**
  - Grabación de reuniones en Android (conversión de audio en el servidor).
  - Pruebas de la app en dispositivos reales de forma sistemática.
  - Revisión de los avisos del linter del React Compiler (24 errores de patrones de refs y render, sin cambiar el comportamiento actual).

## Arquitectura

```
App (Expo Router)                      Servidor (rutas /api/ai en la misma app)
├── src/app/       pantallas          ├── chat+api.ts        → NVIDIA NIM (LLM / visión)
├── src/components/ componentes       ├── extract+api.ts     → texto de PDF, Word, TXT
└── src/lib/       lógica y datos     ├── image+api.ts       → ilustraciones (FLUX)
                                      └── transcribe+api.ts  → NVIDIA Parakeet (ASR)
        │                                       ▲
        └── peticiones HTTP ────────────────────┘
        │
        └── AsyncStorage (notas, reuniones, ideas, pódcasts, rutinas de estudio)
```

- **La app** guarda todos los datos en el dispositivo y muestra la interfaz.
- **El servidor** (las rutas de `src/app/api/`) es el único que conoce la clave de NVIDIA. Recibe las peticiones de la app, las reenvía al modelo y devuelve la respuesta.
- **Almacenes de datos:** cada tipo de contenido tiene su almacén en `src/lib/` (`notes-store`, `meetings-store`, `ideas`, `podcast`, `study`). Los almacenes genéricos comparten `src/lib/collection.tsx`.

## Tecnologías

- **App:** Expo SDK 58, Expo Router, React Native 0.88, React 19, TypeScript.
- **Audio y voz:** expo-audio (grabación), expo-speech (lectura en voz alta), expo-notifications.
- **Archivos:** expo-file-system, expo-document-picker, expo-image-picker, expo-print, expo-sharing, unpdf (PDF), fflate (Word).
- **Interfaz:** react-native-reanimated, react-native-svg, react-native-gesture-handler.
- **IA:** NVIDIA NIM (modelos de lenguaje, visión e imágenes) y NVIDIA Parakeet (reconocimiento de voz).
- **Herramientas:** ESLint (eslint-config-expo), TypeScript, tests con `node --test`.

## Estructura del proyecto

```
NotePlaid/
├── src/
│   ├── app/                      Pantallas y rutas (Expo Router)
│   │   ├── (drawer)/             Menú lateral
│   │   │   ├── (tabs)/notes/     Notas, editor, historial
│   │   │   ├── (tabs)/ai/        Modo IA: reuniones, ideas, matemáticas, estudio, pódcast
│   │   │   ├── (tabs)/reminders/ Recordatorios
│   │   │   ├── settings.tsx      Ajustes
│   │   │   └── trash.tsx         Papelera
│   │   └── api/ai/               Rutas del servidor de IA
│   ├── components/               Componentes de interfaz
│   ├── lib/                      Lógica: almacenes, IA, audio, formato, tema, i18n
│   └── server/riva.ts            Cliente gRPC de NVIDIA Riva (solo servidor)
├── tests/                        Pruebas unitarias y end to end
├── assets/                       Iconos y logo
├── app.json                      Configuración de Expo
├── .env.example                  Plantilla de variables de entorno
└── AGENTS.md                     Guía para agentes de IA que trabajan en el repo
```

## Puesta en marcha

Requisitos: Node.js con npm y una cuenta de NVIDIA para obtener una clave de API.

1. Clona el repositorio e instala las dependencias:
   ```bash
   git clone https://github.com/dzzsee/notePlaid-.git
   cd notePlaid-
   npm install
   ```
2. Crea tu archivo de variables a partir de la plantilla y rellena la clave (ver [Variables de entorno](#variables-de-entorno)):
   ```bash
   cp .env.example .env
   ```
3. Arranca el servidor de desarrollo de Expo:
   ```bash
   npx expo start
   ```
4. Abre la app con Expo Go o con una development build. Algunas funciones (grabación en segundo plano, notificaciones) necesitan una development build y no funcionan en Expo Go.

La app busca el servidor de IA en la misma dirección que el servidor de Expo. Para usar otra dirección, define `EXPO_PUBLIC_API_URL`.

## Variables de entorno

Las variables se leen en el servidor, desde el archivo `.env`. **Nunca les pongas el prefijo `EXPO_PUBLIC_`**: esas variables se incluyen en la app y se verían desde el móvil.

| Variable | Obligatoria | Para qué sirve |
| --- | --- | --- |
| `EXPO_PUBLIC_NVIDIA_API_KEY` | Sí | Clave de la API de NVIDIA |
| `NVIDIA_LLM_BASE_URL` | No | Dirección de la API de chat (por defecto `https://integrate.api.nvidia.com/v1`) |
| `NVIDIA_LLM_MODEL` | No | Modelo de chat (por defecto `nvidia/nemotron-3-ultra-550b-a55b`) |
| `NVIDIA_VISION_MODEL` | No | Modelo que lee fotos de ejercicios |
| `NVIDIA_ASR_FUNCTION_ID` | No | Modelo de voz alojado (por defecto Parakeet para 25 idiomas europeos, incluido español) |
| `NVIDIA_ASR_TRANSPORT` | No | `http` (por defecto) o `grpc` |
| `NVIDIA_ASR_URL` | No | Solo para un contenedor NIM propio |
| `NVIDIA_IMAGE_MODEL` | No | Modelo de ilustraciones |
| `EXPO_PUBLIC_API_URL` | No | Dirección del servidor de IA si no es la del servidor de Expo |

Consulta [`.env.example`](.env.example) para ver los valores completos.

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm start` | Arranca Expo |
| `npm run android` | Arranca en Android |
| `npm run ios` | Arranca en iOS |
| `npm run web` | Arranca en el navegador |
| `npm run lint` | Ejecuta el linter |
| `npx tsc --noEmit` | Comprueba los tipos de TypeScript |
| `npm test` | Pruebas unitarias |
| `npm run test:e2e` | Prueba de extremo a extremo de Ideas (necesita el servidor en marcha y `EXPO_PUBLIC_NVIDIA_API_KEY`) |

## Pruebas

- **Unitarias (`npm test`):** comprueban la lógica de texto del chat de Ideas, como el recorte del historial y la división de respuestas.
- **Extremo a extremo (`npm run test:e2e`):** en Windows, sintetiza una voz, la envía al servidor de transcripción y después al chat, igual que hace la app. Necesita `npx expo start` en marcha.

## Privacidad y datos

- Las notas, reuniones, ideas, pódcasts y rutinas de estudio **se guardan solo en el dispositivo**.
- Para usar la IA, el contenido que elijas (texto, audio o fotos) **se envía al servidor de IA**, que lo reenvía a NVIDIA. Úsalo sabiendo esto.
- La clave de NVIDIA **nunca** llega a la app: solo la conoce el servidor.

## Historial de cambios reciente

| Fecha | Cambio |
| --- | --- |
| 2026-12-09 | Código simplificado: almacén de reuniones unificado, ids y formato compartidos, componentes sin duplicar |
| 2026-12-09 | Comentarios del código en español y cabeceras de guía en cada archivo |
| 2026-12-08 | Ideas con IA, modo voz e integración entre funciones |
| 2026-12-07 | Pódcast con dos voces, dibujos e ilustraciones con IA, modo estudio con examen |
| 2026-12-07 | Solucionador de matemáticas, lectura de PDF y Word, modo IA para reuniones |
| 2026-12-07 | Base de la app: notas, categorías, calendario, recordatorios, navegación e idiomas |

El historial completo está en `git log`.

## Licencia

Consulta [LICENSE](LICENSE).
