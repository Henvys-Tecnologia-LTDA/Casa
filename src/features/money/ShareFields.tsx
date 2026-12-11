import { View } from 'react-native';

import { SHARE_KINDS } from '@/lib/calc';
import type { ShareKind } from '@/lib/types';
import { IntField } from '@/ui/fields';
import { Chip, Hint, Seg } from '@/ui/kit';

// Seletor de natureza do gasto (compartilhado/pessoal/presente), reusado em todo lugar que marca
// algo como pago/comprado: compra (BuySheet, ItemEditorSheet), custo de viagem e conta da casa.
// Só "compartilhado" mostra a divisão (atalhos 50/50, 70/30, 30/70 + percentual livre).
export function ShareFields({ kind, onKind, pct, onPct, nameA }: {
  kind: ShareKind; onKind: (k: ShareKind) => void; pct: string; onPct: (v: string) => void; nameA: string;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Seg label="Natureza do gasto" value={kind} onChange={onKind} options={SHARE_KINDS} />
      {kind !== 'compartilhado' ? (
        <Hint>{kind === 'pessoal' ? 'Fica registrado, mas não entra no acerto do casal.' : 'Fica registrado, mas não entra no acerto nem aparece como gasto do outro.'}</Hint>
      ) : (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Chip label="Meio a meio" on={pct === '50'} onPress={() => onPct('50')} />
            <Chip label={`70% ${nameA}`} on={pct === '70'} onPress={() => onPct('70')} />
            <Chip label={`30% ${nameA}`} on={pct === '30'} onPress={() => onPct('30')} />
          </View>
          <IntField label={`% do gasto para ${nameA} (o resto é do outro)`} value={pct} onChange={onPct} />
        </View>
      )}
    </View>
  );
}
