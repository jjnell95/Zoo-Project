// Order is part of the portable blueprint format. The multipliers
// tint sunlight seen through clean water. Dirty water still looks murky.
export const TANK_LIGHTS=['atoll','pelagic','mangrove','twilight'] as const;
export type TankLight=typeof TANK_LIGHTS[number];
export const isTankLight=(v:unknown):v is TankLight=>TANK_LIGHTS.some(x=>x===v);
export const FILTERS:Record<TankLight,{name:string;swatch:string;light:[number,number,number]}>={
  atoll:{name:'Atoll',swatch:'#56e2e1',light:[.474,.805,1]},
  pelagic:{name:'Open ocean',swatch:'#388ece',light:[.414,.676,.99]},
  mangrove:{name:'Mangrove',swatch:'#53b89d',light:[.53,.862,.798]},
  twilight:{name:'Moonlight',swatch:'#696cb2',light:[.484,.571,.955]},
};
