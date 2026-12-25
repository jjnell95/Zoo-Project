// The one number a face carries. Every corner of a model has a float called `aGlow`, and three things have to travel in it: what the face is
// made of, whether a light comes on in it or is turned on it after dark, and whether it takes the player's paint. They are kept apart here and
// nowhere else. Whoever writes a tag, reads one or reads one on the graphics chip uses this file.
//
//   1 and up    A face that shines (1), or on plants the layer of its bark, coral or ice. Nothing else is packed in with these.
//   0           Plain paint, no grain.
//   below 0     Minus a whole number, field by field from the lowest bit:
//
//     bits 0-6         what it is made of: the layer of the picture its grain comes from (0-31), plus 32 or 64 for the way the grain runs   view-masonry.ts
//     bits 7-8    LAMP what the evening does to it: 1 a pane of window glass, 2 a sign with a light turned on it                            view-mood.ts
//     bits 9-10   ROLE which paint it takes: 1 the main color, 2 the accent                                                                 models-paint.ts
//     bits 11-15  TONE how much lighter or darker than plain that paint is on this face, in sixteenths
//
// Sixteen bits in all, and a 32-bit float is exact to twenty-four. All three corners of a face carry the same tag, and a plainer copy takes the
// tag of one face whole (view-lite.ts), so nothing is ever worked out between two tags. The paint is taken off in the vertex shader: what goes on
// to the pixels as `vGlow` is the material and the lamp alone, under 512, where the rounding of a varying cannot reach the next whole number.
import type * as THREE from 'three';

export const WINDOW = 1, SIGN = 2;
export type Lamp = 0 | typeof WINDOW | typeof SIGN;
export type Role = 0 | 1 | 2;
const LAMP = 128, ROLE = 512, TONE = 2048, TONES = 31;

const code = (tag: number): number => (tag < 0 ? Math.round(-tag) : 0);
/** Layer and grain, as view-masonry.ts writes them. */
export const surfaceOf = (tag: number): number => code(tag) % LAMP;
export const lampOf = (tag: number): Lamp => ((code(tag) >> 7) & 3) as Lamp;
export const roleOf = (tag: number): Role => ((code(tag) >> 9) & 3) as Role;
/** What a paint is multiplied by on this face. */
export const toneOf = (tag: number): number => (code(tag) >> 11) / 16;

/** What a face takes of the paint, ready to be put on. 0 is nothing. */
export const paintMark = (role: Role, tone: number): number => (role ? role * ROLE + Math.min(TONES, Math.round(tone * 16)) * TONE : 0);

type Tags = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
const put = (a: Tags, first: number, v: number) => { for (let k = 0; k < 3; k++) a.setX(first + k, v ? -v : 0); };
/** Each writes one field of the face that starts at corner `first` and leaves the other fields as they are, in whatever order they come. A face that shines of itself is left alone. */
export const setSurface = (a: Tags, first: number, layer: number): void => { const t = a.getX(first); if (t <= 0) put(a, first, code(t) - surfaceOf(t) + layer); };
export const setLamp = (a: Tags, first: number, lamp: Lamp): void => { const t = a.getX(first); if (t <= 0) put(a, first, code(t) + (lamp - lampOf(t)) * LAMP); };
export const setPaint = (a: Tags, first: number, mark: number): void => { const t = a.getX(first); if (t <= 0) put(a, first, code(t) % ROLE + mark); };

/** Vertex shader: `aGlow` goes in, `vGlow` comes out without its paint, and `paintRole` and `paintTone` say what that was. */
export const GLSL_UNTAG = /* glsl */`
int paintBits = aGlow < 0.0 ? int(0.5 - aGlow) >> 9 : 0, paintRole = paintBits & 3; float paintTone = float(paintBits >> 2) / 16.0;
vGlow = aGlow + float(paintBits * ${ROLE});
`;
/** Fragment shader: the two fields that are left in `vGlow`. */
export const GLSL_TAG = /* glsl */`
int tagBits = vGlow < 0.0 ? int(0.5 - vGlow) : 0, madeOf = tagBits & ${LAMP - 1}, lampBits = tagBits >> 7;
`;
