import { router } from 'expo-router';
import { View } from 'react-native';

import { useData } from '@/data/DataProvider';
import { TAB_PHASE } from '@/lib/tabs';
import { Atalho } from '@/ui/Atalho';
import { Label, Muted, Txt } from '@/ui/kit';
import { AppHeader, Loading, Screen } from '@/ui/Screen';
import { ACCENT, C } from '@/ui/theme';

import { useSheets } from '../sheetsCtx';

// "Mais": as áreas de fase (Console, Apê, Viagem) e as telas de apoio, fora da barra principal.
// Nada foi apagado: é só hierarquia. Mostrar uma área na barra continua possível nos Ajustes.
export function MaisScreen() {
  const d = useData();
  const sheets = useSheets();
  const viagemAtiva = d.t.trips.some(t => t.status === 'confirmada' || t.status === 'planejando');
  return (
    <Screen tab="mais" onFab={() => sheets.open({ kind: 'quick' })} fabLabel="Adicionar rápido">
      <AppHeader />
      <View style={{ gap: 4 }}>
        <Txt w="medium" size={28} style={{ letterSpacing: -0.6 }}>Mais</Txt>
        <Muted>As áreas de fase e de apoio da casa de vocês.</Muted>
      </View>
      {!d.ready ? <Loading /> : (
        <>
          <View style={{ gap: 8 }}>
            <Label>Dia a dia</Label>
            <Atalho icon="cart" title="Mercado" sub="A lista do dia a dia dos dois" color={C.ok} onPress={() => router.push('/mercado')} />
            <Atalho icon="book" title="Caderno da casa" sub="Wi-fi, contatos, anotações e garantias" color={ACCENT.mudanca} onPress={() => router.push('/caderno')} />
            <Atalho icon="clock" title="O que mudou" sub="O histórico recente de vocês dois" color={C.muted} onPress={() => router.push('/atividade')} />
          </View>
          <View style={{ gap: 8 }}>
            <Label>Fases da casa</Label>
            {TAB_PHASE.map(k => (
              <Atalho key={k} icon={d.tabs[k].icon} title={d.tabs[k].label} color={ACCENT[k]}
                sub={k === 'viagem' && viagemAtiva ? 'Viagem em planejamento ou confirmada' : k === 'ape' ? 'Simulador e histórico do apê' : k === 'switch' ? 'Console, jogos e acessórios' : 'Custos, cofrinho e mala'}
                onPress={() => router.push(`/${k}` as never)} />
            ))}
          </View>
          <View style={{ gap: 8 }}>
            <Label>Casal</Label>
            <Atalho icon="sliders" title="Ajustes do casal" sub="Abas, avisos, backup e convite" color={C.coral} onPress={() => router.push('/ajustes')} />
            <Atalho icon="share" title="Compartilhar" sub="Mandar listas e resumos" color={C.muted} onPress={() => router.push('/compartilhar')} />
          </View>
        </>
      )}
    </Screen>
  );
}
