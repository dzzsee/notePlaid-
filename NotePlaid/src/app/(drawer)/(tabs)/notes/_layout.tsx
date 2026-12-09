// Pila de navegación de la pestaña Notas.
import { Stack } from 'expo-router';

// Cada pestaña tiene su propia pila, así que al entrar en una nota se mantiene la barra de pestañas y se vuelve aquí.
export default function NotesStack() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
