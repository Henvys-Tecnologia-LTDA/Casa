import { useState } from 'react';
import { View } from 'react-native';

import { useActions } from '@/data/DataProvider';
import { lerItem, secaoDe } from '@/lib/mercado';
import { Btn, Field, Hint } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';

import { useSheets } from '../sheetsCtx';

// Adição rápida universal: um botão +, quatro destinos. Mercado salva direto daqui; os outros
// abrem a janela completa já no assunto certo.
export function QuickSheet({ tipo, onClose }: { tipo?: 'mercado'; onClose: () => void }) {
  const { insert } = useActions();
  const sheets = useSheets();
  const toast = useToast();
  const [txt, setTxt] = useState('');
  const [busy, setBusy] = useState(false);

  async function mercado() {
    const raw = txt.trim();
    if (!raw) return;
    setBusy(true);
    try {
      for (const p of raw.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean)) {
        const { text, qty } = lerItem(p);
        await insert('groceries', { text, qty, cat: secaoDe(text) });
      }
      toast('Na lista do mercado', 'cart');
      onClose();
    } catch (e: any) {
      toast(e?.message || 'Não foi possível salvar.', 'x');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet onClose={onClose} title="Adicionar rápido">
      <Field label="Mercado" value={txt} onChangeText={setTxt} autoFocus={tipo === 'mercado'}
        placeholder="O que falta? Ex.: leite, pão, 2 kg arroz" onSubmit={mercado} />
      <View style={{ alignSelf: 'flex-start' }}>
        <Btn label="Pôr no mercado" icon="cart" busy={busy} disabled={!txt.trim()} onPress={mercado} />
      </View>
      <Hint>Ou crie direto no assunto:</Hint>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Btn label="Tarefa" kind="ghost" size="sm" icon="check" onPress={() => sheets.open({ kind: 'task', task: null })} />
        <Btn label="Conta" kind="ghost" size="sm" icon="receipt" onPress={() => sheets.open({ kind: 'bill', bill: null })} />
        <Btn label="Item da casa" kind="ghost" size="sm" icon="house" onPress={() => sheets.open({ kind: 'item', item: null, list: 'casa' })} />
        <Btn label="Anotação" kind="ghost" size="sm" icon="book" onPress={() => sheets.open({ kind: 'note', note: null })} />
      </View>
    </Sheet>
  );
}
