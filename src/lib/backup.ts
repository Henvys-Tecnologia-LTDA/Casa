import { TABLES, type DataTables, type Household, type TableName } from './types.ts';

// Backup completo do casal em JSON: todas as tabelas, para guardar fora do app e restaurar depois.
// Por segurança ficam de fora o código de convite e o corpo das notas de wi-fi (senha): o backup é
// um arquivo que anda por aí (Drive, WhatsApp) e não deve carregar segredo. Reações também não são
// restauradas: elas apontam para eventos do histórico, que não fazem parte do backup.

export interface Backup {
  app: 'casa-a-dois';
  version: 1;
  exported_at: string;
  household: Pick<Household, 'name' | 'name_a' | 'name_b' | 'tabs' | 'budget_casa' | 'budget_switch'> | null;
  tables: DataTables;
}

export function montarBackup(household: Household | null, t: DataTables, agora = new Date()): Backup {
  const tables = {} as DataTables;
  for (const name of TABLES) {
    const rows = (t[name] as unknown as Record<string, unknown>[]).map(r => {
      const row = { ...r };
      if (name === 'notes' && row.kind === 'wifi') row.body = '';
      return row;
    });
    (tables as unknown as Record<string, unknown>)[name] = rows;
  }
  return {
    app: 'casa-a-dois',
    version: 1,
    exported_at: agora.toISOString(),
    household: household
      ? {
          name: household.name, name_a: household.name_a, name_b: household.name_b,
          tabs: household.tabs, budget_casa: household.budget_casa, budget_switch: household.budget_switch,
        }
      : null,
    tables,
  };
}

export function lerBackup(texto: string): Backup {
  let raw: unknown;
  try { raw = JSON.parse(texto); } catch { throw new Error('Esse arquivo não é um backup válido (JSON ilegível).'); }
  const b = raw as Partial<Backup> | null;
  if (!b || b.app !== 'casa-a-dois' || b.version !== 1 || !b.tables || typeof b.tables !== 'object') {
    throw new Error('Esse arquivo não é um backup do Casa a Dois.');
  }
  const tables = {} as DataTables;
  for (const name of TABLES) {
    const rows = (b.tables as unknown as Record<string, unknown>)[name];
    (tables as unknown as Record<string, unknown>)[name] = Array.isArray(rows)
      ? rows.filter(r => r && typeof r === 'object' && typeof (r as { id?: unknown }).id === 'string')
      : [];
  }
  return { ...(b as Backup), tables };
}

/** Linhas do backup que ainda não existem aqui (por id), na ordem de inserção segura (pais antes dos filhos). */
export function faltantes(backup: Backup, atual: DataTables): { table: TableName; row: Record<string, unknown> }[] {
  const out: { table: TableName; row: Record<string, unknown> }[] = [];
  for (const name of TABLES) {
    if (name === 'reactions') continue; // apontam para o histórico, fora do backup
    const ids = new Set((atual[name] as { id: string }[]).map(r => r.id));
    for (const r of backup.tables[name] as unknown as Record<string, unknown>[]) {
      if (!ids.has(String(r.id))) out.push({ table: name, row: r });
    }
  }
  return out;
}

export function resumoBackup(backup: Backup): number {
  return TABLES.reduce((s, name) => s + backup.tables[name].length, 0);
}
