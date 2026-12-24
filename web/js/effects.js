// The fifteen effects. The same names, kinds and times as in shared/show.lua and client/world.lua.
// kind: 'ground' brings its own trail, 'air' is a burst at a height. burst, life: ms.
const RWB = ['e2574c', 'f6eedb', '5b93d6'];
const RGW = ['e2574c', '4fae78', 'f6eedb'];
const GOLD = ['ffcf7a', 'fff0cf', 'ff9d4a'];

export const EFFECTS = {
  rocket: { kind: 'ground', tint: true, figure: 'willow', burst: 1400, life: 4500 },
  mortar: { kind: 'ground', tint: true, figure: 'shots', burst: 700, life: 3500 },
  candle: { kind: 'ground', tint: true, figure: 'stars', burst: 700, life: 3500 },
  fountain: { kind: 'ground', tint: true, figure: 'fountain', burst: 0, life: 5000 },
  peony: { kind: 'air', figure: 'peony', colours: GOLD, life: 3000 },
  salute: { kind: 'air', figure: 'salute', colours: ['ffffff', 'fff4dc'], life: 2000 },
  fizzle: { kind: 'air', figure: 'fizzle', colours: ['fff2cf', 'ffd98a'], life: 3500 },
  burst_rwb: { kind: 'air', figure: 'burst', colours: RWB, life: 3500 },
  ring_rwb: { kind: 'air', figure: 'ring', colours: RWB, life: 3500 },
  spiral_rwb: { kind: 'air', figure: 'spiral', colours: RWB, life: 3500 },
  repeat_rwb: { kind: 'air', figure: 'repeat', colours: RWB, life: 4000 },
  burst_rgw: { kind: 'air', figure: 'burst', colours: RGW, life: 3500 },
  ring_rgw: { kind: 'air', figure: 'ring', colours: RGW, life: 3500 },
  spiral_rgw: { kind: 'air', figure: 'spiral', colours: RGW, life: 3500 },
  repeat_rgw: { kind: 'air', figure: 'repeat', colours: RGW, life: 4000 },
};
export const NAMES = Object.keys(EFFECTS);

/** The colours that an effect with this cue colour shows */
export const coloursOf = (effect, colour) => EFFECTS[effect].colours ?? [colour, 'fff2d8'];
