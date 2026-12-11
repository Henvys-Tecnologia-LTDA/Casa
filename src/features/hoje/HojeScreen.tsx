import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useActions, useData } from '@/data/DataProvider';
import { contasDoMes, situacao } from '@/lib/contas';
import { dayLabel, daysUntil, money, ymOf } from '@/lib/format';
import { concluirRepetida } from '@/lib/tarefas';
import type { Task } from '@/lib/types';
import { Atalho } from '@/ui/Atalho';
import { Btn, CheckBox, Empty, Label, Muted, Panel, Pill, Txt } from '@/ui/kit';
import { AppHeader, Loading, Screen } from '@/ui/Screen';
import { C, R } from '@/ui/theme';
import { useToast } from '@/ui/Toast';

import { AtalhoMercado } from '../mercado/MercadoScreen';
import { useSheets } from '../sheetsCtx';

// Tela "Hoje": a entrada do app. Junta o que pede atenção agora — contas vencendo, tarefas de hoje
// ou atrasadas, mercado, garantia vencendo, viagem chegando e opção que baixou de preço — sem
// apagar nenhuma área: as abas continuam sendo onde cada assunto mora.

const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function HojeScreen() {
  const d = useData();
  const { update, insert, me } = useActions();
  const sheets = useSheets();
  const toast = useToast();
  const [hoje] = useState(hojeISO);
  const [ym] = useState(() => ymOf(Date.now()));

  const contas = contasDoMes(d.t.bills, d.t.bill_payments, ym).lista
    .map(x => ({ ...x, sit: situacao(x.b, x.pago, ym) }))
    .filter(x => !x.sit.pago && x.sit.dias <= 7);
  const tarefas = d.t.tasks
    .filter(t => !t.done && t.due && t.due <= hoje)
    .sort((a, b) => String(a.due).localeCompare(String(b.due)));
  const mercado = d.t.groceries.filter(g => !g.done);
  const garantias = d.t.items.filter(i => {
    const dias = daysUntil(i.warranty_until);
    return i.bought && dias != null && dias <= 60;
  }).sort((a, b) => String(a.warranty_until).localeCompare(String(b.warranty_until)));
  const viagem = d.t.trips
    .filter(t => (t.status === 'confirmada' || t.status === 'planejando') && t.start_date && (daysUntil(t.start_date) ?? 999) >= 0)
    .sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)))[0];
  const baixou = d.t.items.filter(i => {
    if (i.bought || !(Number(i.price) > 0)) return false;
    const menor = Math.min(...(i.options || []).map(o => Number(o.price) || Infinity));
    return menor < Number(i.price);
  }).slice(0, 3);
  const nada = !contas.length && !tarefas.length && !mercado.length && !garantias.length && !viagem && !baixou.length;

  async function concluirTarefa(t: Task) {
    try {
      if (t.repeat) {
        const patch = concluirRepetida(t, me);
        await update('tasks', t.id, patch);
        toast(`Feito! Próxima: ${dayLabel(patch.due)}`, 'repeat');
      } else {
        await update('tasks', t.id, { done: true, doing: false, done_by: me, done_at: new Date().toISOString() });
        toast('Feito!', 'check');
      }
    } catch (e: any) { toast(e?.message || 'Não foi possível concluir.', 'x'); }
  }
  async function manutencao(nome: string) {
    try {
      await insert('tasks', { title: `Revisar garantia: ${nome}`, due: hoje });
      toast('Tarefa de manutenção criada na Rotina', 'check');
    } catch (e: any) { toast(e?.message || 'Não foi possível criar a tarefa.', 'x'); }
  }

  return (
    <Screen tab="hoje" onFab={() => sheets.open({ kind: 'quick' })} fabLabel="Adicionar rápido">
      <AppHeader />
      {!d.ready ? <Loading /> : (
        <>
          <View style={{ gap: 4 }}>
            <Txt w="medium" size={28} style={{ letterSpacing: -0.6 }}>Hoje</Txt>
            <Muted>{dayLabel(hoje, true)} · o que pede atenção de vocês agora.</Muted>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Btn label="Mercado" size="sm" icon="cart" onPress={() => sheets.open({ kind: 'quick', tipo: 'mercado' })} />
            <Btn label="Tarefa" kind="ghost" size="sm" icon="check" onPress={() => sheets.open({ kind: 'task', task: null })} />
            <Btn label="Conta" kind="ghost" size="sm" icon="receipt" onPress={() => sheets.open({ kind: 'bill', bill: null })} />
            <Btn label="Item da casa" kind="ghost" size="sm" icon="house" onPress={() => sheets.open({ kind: 'item', item: null, list: 'casa' })} />
          </View>

          <AtalhoMercado />

          {nada ? (
            <Empty icon="sun" title="Tudo tranquilo por hoje" text="Nenhuma conta vencendo, tarefa atrasada ou garantia no fim. Aproveitem o dia." />
          ) : null}

          {contas.length ? (
            <Panel title="Contas vencendo" icon="receipt" right={<Btn label="Ver todas" kind="ghost" size="xs" onPress={() => router.push('/dinheiro')} />}>
              {contas.map(({ b, sit }) => (
                <Linha key={b.id} titulo={b.name} sub={`${money(b.amount)} · ${sit.label}`} pill={sit.cls === 'alta' ? 'alta' : 'media'}
                  onPress={() => sheets.open({ kind: 'billpay', billId: b.id, ym })} />
              ))}
            </Panel>
          ) : null}

          {tarefas.length ? (
            <Panel title="Tarefas de hoje e atrasadas" icon="check" right={<Btn label="Rotina" kind="ghost" size="xs" onPress={() => router.push('/mudanca')} />}>
              {tarefas.slice(0, 6).map(t => (
                <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}>
                  <CheckBox checked={false} onChange={() => concluirTarefa(t)} label={`Concluir: ${t.title}`} />
                  <Pressable style={{ flex: 1 }} onPress={() => sheets.open({ kind: 'task', task: t })} accessibilityRole="button">
                    <Txt size={15.5}>{t.title}</Txt>
                    <Muted size={12.5}>{t.due === hoje ? 'para hoje' : `desde ${dayLabel(t.due)}`}{t.who ? ` · ${d.whoLabel(t.who)}` : ''}</Muted>
                  </Pressable>
                </View>
              ))}
            </Panel>
          ) : null}

          {mercado.length ? (
            <Panel title={`Mercado (${mercado.length})`} icon="cart" right={<Btn label="Abrir lista" kind="ghost" size="xs" onPress={() => router.push('/mercado')} />}>
              <Muted size={14}>{mercado.slice(0, 6).map(g => g.text).join(' · ')}{mercado.length > 6 ? '…' : ''}</Muted>
            </Panel>
          ) : null}

          {garantias.length ? (
            <Panel title="Garantias no fim" icon="shield">
              {garantias.map(i => {
                const dias = daysUntil(i.warranty_until) ?? 0;
                return (
                  <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
                    <View style={{ flex: 1 }}>
                      <Txt w="semibold">{i.name}</Txt>
                      <Muted size={12.5}>{dias < 0 ? `garantia venceu em ${dayLabel(i.warranty_until, true)}` : `garantia até ${dayLabel(i.warranty_until, true)} (${dias} dias)`}</Muted>
                    </View>
                    <Btn label="Criar tarefa" kind="ghost" size="xs" icon="check" onPress={() => manutencao(i.name)} />
                  </View>
                );
              })}
            </Panel>
          ) : null}

          {baixou.length ? (
            <Panel title="Baixou de preço" icon="receipt">
              {baixou.map(i => {
                const menor = Math.min(...(i.options || []).map(o => Number(o.price) || Infinity));
                return <Linha key={i.id} titulo={i.name} sub={`de ${money(i.price)} para ${money(menor)} numa das opções`} pill="ok"
                  onPress={() => sheets.open({ kind: 'detail', id: i.id })} />;
              })}
            </Panel>
          ) : null}

          {viagem ? (
            <Atalho icon="suitcase" title={viagem.name} color={C.coral}
              sub={`${viagem.destination || 'Viagem'} · faltam ${daysUntil(viagem.start_date)} dias`}
              onPress={() => router.push(`/trip/${viagem.id}` as never)} />
          ) : null}

          <View style={{ gap: 8 }}>
            <Label>Áreas do casal</Label>
            <Atalho icon="clock" title="O que mudou" sub="O histórico recente de vocês dois" color={C.muted} onPress={() => router.push('/atividade')} />
          </View>
        </>
      )}
    </Screen>
  );
}

function Linha({ titulo, sub, pill, onPress }: { titulo: string; sub: string; pill: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12,
        borderWidth: 1, borderColor: C.line, borderRadius: R.card, backgroundColor: pressed ? C.pressed : C.surface,
      })}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt w="semibold">{titulo}</Txt>
        <Muted size={12.5}>{sub}</Muted>
      </View>
      <Pill label={pill === 'ok' ? 'economia' : pill === 'alta' ? 'urgente' : 'esta semana'} kind={pill} />
    </Pressable>
  );
}
