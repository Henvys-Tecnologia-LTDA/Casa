// Confere o backup JSON: monta, relê, garante que senha de wi-fi não vaza e que a restauração
// só insere o que falta. Uso: npm run test:backup
import { faltantes, lerBackup, montarBackup, resumoBackup } from '../src/lib/backup.ts';
import { TABLES, type DataTables } from '../src/lib/types.ts';

const t = Object.fromEntries(TABLES.map(n => [n, []])) as unknown as DataTables;
(t.notes as unknown[]).push({ id: 'n1', household_id: 'h', kind: 'wifi', title: 'Casa', body: 'segredo', phone: '', sort_order: 0, created_at: '', updated_at: '' });
(t.groceries as unknown[]).push({ id: 'g1', household_id: 'h', text: 'leite', qty: '', cat: 'outros', done: false, done_at: null, by_user: null, created_at: '', updated_at: '' });
(t.reactions as unknown[]).push({ id: 'r1', household_id: 'h', event_id: 1, emoji: '❤️', by_user: null, created_at: '' });

const backup = montarBackup(null, t, new Date('2026-12-11T12:00:00Z'));
const texto = JSON.stringify(backup);
let fails = 0;
const ok = (cond: boolean, msg: string) => { if (!cond) { fails++; console.log('FALHOU:', msg); } };

ok(!texto.includes('segredo'), 'senha de wi-fi vazou no backup');
ok(resumoBackup(backup) === 3, 'resumo conta todas as linhas');
const relido = lerBackup(texto);
ok(relido.tables.groceries.length === 1, 'relê as tabelas');
ok(faltantes(relido, t).length === 0, 'nada falta quando já existe tudo (reações fora)');
const vazio = Object.fromEntries(TABLES.map(n => [n, []])) as unknown as DataTables;
ok(faltantes(relido, vazio).length === 2, 'restaura nota e mercado, sem reações');
try { lerBackup('{"app":"outro"}'); ok(false, 'aceitou backup de outro app'); } catch { /* esperado */ }
try { lerBackup('não é json'); ok(false, 'aceitou texto inválido'); } catch { /* esperado */ }

console.log(fails ? `${fails} falha(s)` : 'backup ok');
process.exit(fails ? 1 : 0);
