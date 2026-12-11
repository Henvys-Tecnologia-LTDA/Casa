import type { Household, TabKey } from './types';

// Abas do app: navegação enxuta do dia a dia (Hoje, Casa, Dinheiro, Rotina, Mais). As áreas de fase
// (Console, Apê, Viagem) ficam escondidas por padrão e moram no "Mais"; cada casal pode renomear,
// trocar o ícone ou mostrar/esconder nos ajustes (salvo em households.tabs).

export const TAB_ORDER: TabKey[] = ['hoje', 'casa', 'dinheiro', 'mudanca', 'mais', 'switch', 'ape', 'viagem'];

/** Abas principais da barra inferior, na ordem. */
export const TAB_MAIN: TabKey[] = ['hoje', 'casa', 'dinheiro', 'mudanca', 'mais'];

/** Áreas de fase: fora da barra por padrão, acessíveis pelo "Mais". */
export const TAB_PHASE: TabKey[] = ['switch', 'ape', 'viagem'];

export const TAB_DEFAULTS: Record<TabKey, { label: string; icon: string }> = {
  hoje: { label: 'Hoje', icon: 'sun' },
  casa: { label: 'Casa', icon: 'house' },
  dinheiro: { label: 'Dinheiro', icon: 'wallet' },
  mudanca: { label: 'Rotina', icon: 'repeat' },
  mais: { label: 'Mais', icon: 'grid' },
  switch: { label: 'Console', icon: 'gamepad' },
  ape: { label: 'Apê', icon: 'building' },
  viagem: { label: 'Viagem', icon: 'suitcase' },
};

export const TAB_HINT: Record<TabKey, string> = {
  hoje: 'O que importa hoje: contas, tarefas e mercado',
  casa: 'Compras da casa por cômodo',
  dinheiro: 'Metas e calendário de parcelas',
  mudanca: 'Tarefas da casa, com repetição e revezamento',
  mais: 'Console, apê, viagens, caderno e ajustes',
  switch: 'Videogame, jogos e acessórios (ou outra lista de compras)',
  ape: 'Simulador de financiamento do apê',
  viagem: 'Custos, cofrinho e mala das viagens',
};

export const TAB_ICON_CHOICES = [
  'house', 'sofa', 'pot', 'bed', 'gamepad', 'switch', 'joycon', 'ticket', 'desk', 'plant',
  'building', 'truck', 'box', 'suitcase', 'plane', 'camera', 'wallet', 'heart', 'gift', 'star', 'trophy', 'calendar',
  'sun', 'grid', 'repeat', 'cart', 'book',
];

export interface TabInfo { key: TabKey; label: string; icon: string; hidden: boolean }

export function resolveTabs(h: Pick<Household, 'tabs'> | null | undefined): Record<TabKey, TabInfo> {
  const cfg = (h?.tabs && typeof h.tabs === 'object' ? h.tabs : {}) as Household['tabs'];
  const out = {} as Record<TabKey, TabInfo>;
  for (const k of TAB_ORDER) {
    const c = cfg[k] || {};
    out[k] = {
      key: k,
      label: String(c.label || '').trim() || TAB_DEFAULTS[k].label,
      icon: c.icon || TAB_DEFAULTS[k].icon,
      // Fase escondida por padrão: só aparece na barra se o casal mostrar nos ajustes.
      hidden: TAB_PHASE.includes(k) ? c.hidden !== false : !!c.hidden,
    };
  }
  if (TAB_MAIN.every(k => out[k].hidden)) out.hoje.hidden = false; // sempre sobra uma aba
  return out;
}

export const firstVisibleTab = (tabs: Record<TabKey, TabInfo>) => TAB_MAIN.find(k => !tabs[k].hidden) || 'hoje';
