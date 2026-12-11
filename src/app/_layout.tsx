import {
  CormorantGaramond_500Medium_Italic, CormorantGaramond_600SemiBold_Italic,
} from '@expo-google-fonts/cormorant-garamond';
import { Jost_300Light, Jost_400Regular, Jost_500Medium, Jost_600SemiBold } from '@expo-google-fonts/jost';
import { useFonts } from 'expo-font';
import { type Href, router, Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider } from '@/data/session';
import { PhotoEditorProvider } from '@/ui/PhotoEditor';
import { ConfirmProvider } from '@/ui/Sheet';
import { Splash } from '@/ui/Splash';
import { carregarTema, lembrarCaminho, PALETA, useTema } from '@/ui/theme';
import { ToastProvider } from '@/ui/Toast';

SplashScreen.preventAutoHideAsync().catch(() => {});
carregarTema(); // no celular, a escolha de tema guardada (claro, escuro ou automático)

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Jost_300Light, Jost_400Regular, Jost_500Medium, Jost_600SemiBold,
    CormorantGaramond_500Medium_Italic, CormorantGaramond_600SemiBold_Italic,
  });
  const tema = useTema();
  const path = usePathname();
  const ready = (loaded || !!error) && tema.pronto;
  const bg = tema.escuro ? PALETA.escuro.bg : PALETA.claro.bg;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  useEffect(() => { lembrarCaminho(path); }, [path]);
  // Web: foco visível para quem navega pelo teclado (Tab), sem mudar o visual do toque.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = document.createElement('style');
    el.textContent = ':focus-visible{outline:2px solid #C4664A;outline-offset:2px;border-radius:6px}';
    document.head.appendChild(el);
    return () => { el.remove(); };
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'web') SystemUI.setBackgroundColorAsync(bg).catch(() => {});
  }, [bg]);
  // Trocou o tema: tudo abaixo é desenhado de novo (key) e o app volta para a tela em que estava.
  useEffect(() => {
    if (!tema.versao || tema.volta === '/') return;
    const t = setTimeout(() => router.navigate(tema.volta as Href), 0);
    return () => clearTimeout(t);
  }, [tema.versao, tema.volta]);

  if (!ready) return <Splash label={false} />;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <KeyboardProvider>
        <SessionProvider>
          <ToastProvider key={tema.versao}>
            <ConfirmProvider>
              <PhotoEditorProvider>
                <StatusBar style={tema.escuro ? 'light' : 'dark'} />
                <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: bg }, animation: 'fade' }} />
              </PhotoEditorProvider>
            </ConfirmProvider>
          </ToastProvider>
        </SessionProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
