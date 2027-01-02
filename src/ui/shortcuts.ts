// Commands shared between the live desk, its tooltips and How to play.
// Keep keyboard-layout-sensitive text shortcuts ('/' and '?') in ui.ts.
import type { Category, ListId } from './app.ts';

export const catalogKeys: Record<string, Category> = {
  KeyB: 'barriers', KeyL: 'animals', KeyH: 'buildings', KeyN: 'staff',
  KeyT: 'ground', KeyJ: 'plants', KeyY: 'paths', KeyU: 'ocean', KeyI: 'dinos',
};
export const listKeys: Record<string, ListId> = { KeyA: 'animals', KeyG: 'guests', KeyE: 'exhibits', KeyS: 'staff' };
export const deskActions = {
  habitat: ['L', 'Habitat designer'], gap: ['B', 'Fill a gap'], walk: ['Y', 'Exhibit walk'],
  workshop: ['H', 'Building workshop'], plaza: ['J', 'Plazas'], transport: ['T', 'Transport'],
  colors: ['C', 'Colors and paint'], office: ['P', 'Park office and gradual growth'],
  live: ['U', 'Run the zoo on a live map'], next: ['N', 'Go to the next problem'],
  zoo: ['Z', 'Zoo status'], guide: ['M', 'Park guide'], spotlight: ['V','Watch must-see animals'],
  underwater: ['I','Enter the nearest boardwalk or gallery'],
} as const;
export type DeskAction = keyof typeof deskActions;
export const shifted = new Map(Object.entries(deskActions).map(([id, [key]]) => ['Key' + key, id as DeskAction]));
export const deskHint = (id: DeskAction) => deskActions[id][1] + ' (Shift + ' + deskActions[id][0] + ')';
export const editKeys = {
  undo: ['Z','Undo'], redo: ['Y','Redo'], save: ['S','Save game'],
  copy: ['C','Copy part of the zoo'], move: ['X','Move part of the zoo'], paste: ['V','Take up the last copy'],
} as const;
/** Ctrl and Cmd commands follow the letter printed on the key: Z and Y change places on a German keyboard. Where the key types no Latin letter, its position counts. */
export const letterCode = (e: { key?: string; code: string }) => /^[a-z]$/i.test(e.key ?? '') ? 'Key' + e.key!.toUpperCase() : e.code;
export const editCommand = (e: Pick<KeyboardEvent,'metaKey'|'ctrlKey'|'altKey'|'shiftKey'|'code'> & { key?: string }) => {
  if (e.altKey || !(e.metaKey || e.ctrlKey)) return;
  const code = letterCode(e);
  if (e.shiftKey) return code==='KeyZ' ? 'redo' : undefined;
  return (Object.keys(editKeys) as (keyof typeof editKeys)[]).find(id => 'Key'+editKeys[id][0]===code);
};
export function modKey() {
  return typeof navigator !== 'undefined' && /Mac|iPad|iPhone|iPod/.test(navigator.platform) ? 'Cmd' : 'Ctrl';
}
export function commandHelp(label: (tab: Category) => string) {
  const mod = modKey();
  return [
    ...Object.values(deskActions).map(([key,text]) => ['Shift ' + key,text]),
    ...Object.entries(catalogKeys).map(([code,cat])=>[code.slice(3),label(cat)]),
    ...Object.entries(listKeys).map(([code,name])=>['Shift ' + code.slice(3),name[0].toUpperCase()+name.slice(1)+' list']),
    ...Object.values(editKeys).map(([key,text]) => [mod+' '+key,text]),
    [mod + ' Shift Z','Redo the last change'],
  ];
}
