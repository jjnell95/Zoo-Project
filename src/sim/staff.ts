import type { Sim, Staff, StaffRole } from '../core/types.ts';
export const WAGES: Record<StaffRole, number> = { keeper: 140, aquarist: 160, vet: 220, groundskeeper: 110, educator: 130 };
export function hireStaff(_s: Sim, _role: StaffRole, _x: number, _y: number): Staff { throw new Error('stub'); }
export function tickStaff(_s: Sim): void {}
