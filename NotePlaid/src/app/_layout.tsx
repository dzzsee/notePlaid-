// Raíz de la app: carga los proveedores de datos (notas, reuniones, ideas…), el tema y el idioma.
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { I18nProvider } from '../lib/i18n';
import { IdeaProvider } from '../lib/ideas/ideas';
import { MeetingsProvider } from '../lib/meetings-store';
import { NotesProvider } from '../lib/notes-store';
import { PodcastProvider } from '../lib/podcast/podcast';
import { StudyProvider } from '../lib/study/study';
import { ThemeProvider, useColors, useThemePref } from '../lib/theme-context';

export default function RootLayout() {
  // Al tocar un recordatorio se abre su nota, esté donde esté la app.
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const noteId = response.notification.request.content.data?.noteId;
      if (typeof noteId === 'string') router.push(`/notes/note/${noteId}`);
    });
    return () => sub.remove();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <I18nProvider>
        <ThemeProvider>
          <NotesProvider>
            <MeetingsProvider>
              <StudyProvider>
                <PodcastProvider>
                  <IdeaProvider>
                    <Shell />
                  </IdeaProvider>
                </PodcastProvider>
              </StudyProvider>
            </MeetingsProvider>
          </NotesProvider>
        </ThemeProvider>
      </I18nProvider>
    </GestureHandlerRootView>
  );
}

function Shell() {
  const colors = useColors();
  const { scheme } = useThemePref();
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(drawer)" />
      </Stack>
    </>
  );
}
