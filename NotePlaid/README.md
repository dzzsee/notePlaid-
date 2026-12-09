# NotePlaid

NotePlaid es una app de notas para móvil (Expo / React Native) con un modo IA integrado. La idea es que todo lo que escribes, grabas o piensas quede en un solo sitio y la IA pueda trabajar con ello: resumir reuniones, ayudarte a estudiar, desarrollar ideas o convertir tus notas en un pódcast.

La app funciona en español e inglés.

## Qué hace

### Notas
- Notas de texto y listas de tareas, con colores y categorías.
- Historial de versiones de cada nota y papelera para recuperar lo borrado.
- Plantillas, búsqueda avanzada y filtros.
- Vista de calendario semanal y mensual.
- Dibujos e ilustraciones generadas con IA dentro de las notas.
- Adjuntos: PDF, Word, texto e imágenes.
- Exportación a Markdown y PDF.
- Recordatorios con notificaciones.

### Modo IA
- **Reuniones:** graba una reunión, la transcribe (NVIDIA Parakeet) y genera resúmenes y otros documentos a partir de ella.
- **Matemáticas:** resuelve ejercicios, dibuja gráficas y lee ejercicios a partir de una foto.
- **Estudio:** sesiones Pomodoro sobre tu material, con examen final y análisis de resultados.
- **Pódcast:** convierte notas, reuniones o ideas en un pódcast a dos voces.
- **Ideas:** escribe o dicta una idea y la IA la analiza (puntos fuertes y débiles, preguntas para pensar, cómo ampliarla y mejorarla) sin reescribírtela.

Las funciones están conectadas: cualquier herramienta de IA puede usar tus notas, reuniones e ideas como material de partida.

## Cómo funciona

- **App:** Expo SDK 58 con Expo Router. Las pantallas están en `src/app/`; los componentes en `src/components/` y la lógica en `src/lib/`.
- **Datos:** se guardan en el propio dispositivo con AsyncStorage.
- **Servidor de IA:** las rutas de `src/app/api/ai/` (chat, extracción, imágenes y transcripción) llaman a NVIDIA NIM desde el servidor, así que la clave de la API nunca llega a la app.

## Puesta en marcha

1. Instala las dependencias:
   ```bash
   npm install
   ```
2. Copia `.env.example` a `.env` y rellena `NVIDIA_API_KEY`. No pongas el prefijo `EXPO_PUBLIC_` a ninguna clave.
3. Arranca el servidor de desarrollo:
   ```bash
   npx expo start
   ```

La app busca el servidor de IA en la misma dirección que el servidor de Expo. Para usar otro, define `EXPO_PUBLIC_API_URL`.

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm start` | Arranca Expo |
| `npm run android` / `ios` / `web` | Arranca en una plataforma concreta |
| `npm run lint` | Pasa el linter |
| `npm test` | Tests unitarios |
| `npm run test:e2e` | Prueba de extremo a extremo del flujo de Ideas (necesita el servidor en marcha y `NVIDIA_API_KEY`) |

## Licencia

MIT. Consulta [LICENSE](LICENSE).
