import { useState } from 'react';
import { Platform, View } from 'react-native';

import { useActions, useData } from '@/data/DataProvider';
import { faltantes, lerBackup, montarBackup, resumoBackup } from '@/lib/backup';
import { ymOf } from '@/lib/format';
import { csv, planilha, type Planilha } from '@/lib/planilha';
import { Btn, Field, Hint, Panel } from '@/ui/kit';
import { salvarArquivo } from '@/ui/exportar';
import { useConfirm } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';

// Exportar: planilhas por assunto + backup completo em JSON, com restauração que só insere o que
// falta (nunca apaga nem sobrescreve o que já está no app).
export function ExportPanel() {
  const d = useData();
  const { insert, hid, me } = useActions();
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState<string | null>(null);
  const [colado, setColado] = useState('');
  const agora = new Date();
  const hoje = `${ymOf(agora)}-${String(agora.getDate()).padStart(2, '0')}`;

  const opcoes: [Planilha, string, boolean][] = [
    ['compras', `Compras (${d.tabLabel('casa')} e ${d.tabLabel('switch')})`, d.t.items.length > 0],
    ['tarefas', d.tabLabel('mudanca'), d.t.tasks.length > 0],
    ['viagens', d.tabLabel('viagem'), d.t.trip_costs.length > 0],
    ['apes', d.tabLabel('ape'), d.t.apartments.length > 0],
    ['dinheiro', 'Metas e acertos', d.t.goals.length + d.t.settlements.length > 0],
  ];

  async function exportar(tipo: Planilha) {
    setBusy(tipo);
    try {
      const rows = planilha(tipo, d.t, { tabLabel: d.tabLabel, nm: d.nm, whoLabel: w => d.whoLabel(w) });
      await salvarArquivo(`casa-a-dois-${tipo}-${hoje}.csv`, csv(rows));
      toast(rows.length > 1 ? 'Planilha pronta' : 'Planilha pronta (ainda sem linhas)', 'check');
    } catch (e: any) {
      toast(e?.message || 'Não deu para exportar.', 'x');
    } finally {
      setBusy(null);
    }
  }

  async function backup() {
    setBusy('backup');
    try {
      const b = montarBackup(d.household, d.t);
      await salvarArquivo(`casa-a-dois-backup-${hoje}.json`, JSON.stringify(b, null, 2), 'application/json');
      toast(`Backup pronto (${resumoBackup(b)} registros)`, 'check');
    } catch (e: any) {
      toast(e?.message || 'Não deu para gerar o backup.', 'x');
    } finally {
      setBusy(null);
    }
  }

  async function restaurar(texto: string) {
    let b;
    try { b = lerBackup(texto); } catch (e: any) { toast(e?.message || 'Backup inválido.', 'x'); return; }
    const falta = faltantes(b, d.t);
    if (!falta.length) { toast('Nada para restaurar: já está tudo aqui.', 'check'); return; }
    const ok = await confirm({
      title: 'Restaurar backup?',
      text: `${falta.length} ${falta.length === 1 ? 'registro' : 'registros'} do backup ainda não estão no app e serão inseridos. Nada do que já existe é apagado ou alterado.`,
      yes: 'Restaurar',
    });
    if (!ok) return;
    setBusy('restaurar');
    let feitos = 0, falhas = 0;
    for (const { table, row } of falta) {
      const limpa: Record<string, unknown> = { ...row, household_id: hid };
      for (const k of ['by_user', 'bought_by', 'done_by', 'last_done_by']) if (k in limpa) limpa[k] = me;
      try { await insert(table, limpa as never); feitos++; } catch { falhas++; }
    }
    setBusy(null);
    setColado('');
    toast(falhas ? `Restaurados ${feitos}; ${falhas} não entraram.` : `Backup restaurado (${feitos} registros)`, falhas ? 'alert' : 'check');
  }

  function escolherArquivo() {
    if (Platform.OS !== 'web') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (f) restaurar(await f.text());
    };
    input.click();
  }

  return (
    <Panel title="Exportar e backup" icon="share">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {opcoes.filter(o => o[2]).map(([tipo, label]) => (
          <Btn key={tipo} label={label} kind="ghost" size="sm" icon="share" busy={busy === tipo} onPress={() => exportar(tipo)} />
        ))}
      </View>
      <Hint>Planilhas abrem no Excel e no Google Planilhas.</Hint>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Btn label="Backup completo (JSON)" size="sm" icon="download" busy={busy === 'backup'} onPress={backup} />
        {Platform.OS === 'web' ? (
          <Btn label="Restaurar de arquivo" kind="ghost" size="sm" icon="upload" busy={busy === 'restaurar'} onPress={escolherArquivo} />
        ) : null}
      </View>
      <Hint>
        O backup guarda tudo do casal (caderno, mercado, contas, comentários, inspirações…), menos a senha
        do wi-fi e o código de convite. Restaurar só insere o que falta; nunca apaga o que já existe.
      </Hint>
      <Field
        label="Restaurar colando o backup"
        value={colado}
        onChangeText={setColado}
        placeholder="Cole aqui o conteúdo do arquivo de backup…"
        multiline
      />
      {colado.trim() ? (
        <View style={{ alignSelf: 'flex-start' }}>
          <Btn label="Restaurar backup colado" kind="ghost" size="sm" icon="upload" busy={busy === 'restaurar'} onPress={() => restaurar(colado)} />
        </View>
      ) : null}
    </Panel>
  );
}
