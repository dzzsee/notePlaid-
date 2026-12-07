import { Stack } from 'expo-router';

// Each tab owns its own stack, so going into a note keeps the tab bar and returns here.
export default function NotesStack() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
