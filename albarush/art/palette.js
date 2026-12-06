/**
 * ALBARUSH (알바러시) — Official 28-Color Fixed Palette (Resurrect 64 Subset)
 * Synced 1:1 with albarush/art/palette.json for zero-waterfall ES module consumption.
 * Enforces Principle #9 (70% quiet floor/wall neutrals, 30% vivid focal contrast).
 */

export const PALETTE = Object.freeze({
  // 70% Quiet Background & Floor Neutrals
  wallWarm: '#f7efe0',
  wallMint: '#e6f2ed',
  wallCream: '#f6f2e8',
  floorStone: '#dde4e7',
  floorWood: '#e6cfa8',
  floorWoodCalm: '#e8d6b7',
  floorGridSubtle: 'rgba(46, 34, 47, 0.07)',

  // Hue-Shifted Ink & Value Ramps
  inkDark: '#2e222f',
  inkSlate: '#1d313a',
  shadowCool: '#3e3546',
  midSlate: '#625565',
  lightPaper: '#fffdf7',

  // 30% Focal & Interactive Accents
  coral: '#ea4f36',
  coralHi: '#f27d52',
  gold: '#f9c22b',
  goldHi: '#fbff86',
  teal: '#18a999',
  tealHi: '#7ef7c8',
  berry: '#f04f78',
  sky: '#4d9be6',
  skyHi: '#8fd3ff',
  indigo: '#4d65b4',
  sage: '#239063',
  amber: '#f79617',
  crimson: '#b33831',

  // Character Skin Ramps
  skinLight: '#fce0c4',
  skinMid: '#f2c6a0',
  skinShadow: '#c28e67',
});

export default PALETTE;
