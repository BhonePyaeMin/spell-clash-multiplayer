// Shared game rules: used by the authoritative server and read-only by the client (for UI).
export const MAX_HP = 100;
export const ROUND_MS = 35000; // combat time between spelling challenges
export const CHOOSE_MS = 15000;
export const RESULT_MS = 3200;
export const DEFAULT_SPELL_SECONDS = 10;
export const PENALTY_HP = 10;
export const MOVE = { WALK: 4.2, RUN: 7, SPRINT: 10.5, ROLL: 12, ROLL_TIME: 0.45, ROLL_CD: 1100, IFRAME: 420 };

export const COLORS = ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#8e24aa', '#fb8c00'];
export const COLOR_NAMES = ['Crimson', 'Azure', 'Emerald', 'Gold', 'Violet', 'Ember'];
export const STYLES = ['Knight Helm', 'Horned Helm', 'Wizard Hat'];

// Category -> exact answers (exact match after trim/lowercase/space-collapse; no auto-correction)
export const CATEGORIES = {
  sword: { label: 'SWORD', word: 'SWORD', icon: '⚔️', answers: { sword: 'sword', saw: 'saw', sauce: 'sauce' } },
  shield: { label: 'SHIELD', word: 'SHIELD', icon: '🛡️', answers: { shield: 'shield', sheep: 'sheep', sheet: 'sheet', 'google sheet': 'gsheet' } },
  bow: { label: 'BOW', word: 'BOW', icon: '🏹', answers: { bow: 'bow', bowl: 'bowl', boas: 'boas' } },
};
export const REAL_ITEM = { sword: 'sword', shield: 'shield', bow: 'bow' };

export function normalizeAnswer(s) {
  return String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 24);
}
export function resolveAnswer(category, text) {
  const a = CATEGORIES[category]?.answers;
  const n = normalizeAnswer(text);
  return a && Object.prototype.hasOwnProperty.call(a, n) ? a[n] : null;
}

// Attack definitions. melee: {dmg,range,arc,windup,cd,kb}; proj: {proj,dmg,speed,grav,radius,life,count,spread,...}
const melee = (dmg, range, arc, windup, cd, kb, extra = {}) => ({ type: 'melee', dmg, range, arc, windup, cd, kb, ...extra });
const proj = (p, dmg, speed, grav, radius, life, windup, cd, kb, extra = {}) => ({ type: 'proj', proj: p, dmg, speed, grav, radius, life, windup, cd, kb, count: 1, spread: 0, ...extra });

export const ITEMS = {
  fists: { name: 'Bare Fists', real: true, blockMul: 0.5, desc: 'No weapon yet', light: melee(5, 2, 100, 120, 450, 2), heavy: melee(9, 2.2, 100, 300, 1000, 5) },
  sword: { name: 'Real Sword', real: true, blockMul: 0.4, desc: 'Slash combos; 3rd hit hits harder', light: melee(10, 2.9, 120, 150, 480, 3.5, { combo: true }), heavy: melee(22, 3.3, 140, 380, 1300, 8) },
  shield: { name: 'Real Shield', real: true, blockMul: 0.1, desc: 'Best block; shield bash', light: melee(8, 2.2, 100, 150, 700, 7), heavy: melee(14, 2.5, 110, 350, 1500, 12) },
  bow: { name: 'Real Bow', real: true, blockMul: 0.6, desc: 'Hold E to charge shots', light: proj('arrow', 8, 38, 6, 0.45, 2.5, 80, 600, 2.5), heavy: proj('arrow', 10, 30, 6, 0.5, 3, 80, 1200, 6, { chargeable: true }) },
  saw: { name: 'Mechanical Saw', funny: true, blockMul: 0.6, desc: 'Weak, but spins!', light: melee(6, 2.4, 110, 120, 350, 1.5), heavy: melee(13, 3.2, 360, 250, 1400, 6, { spin: true }) },
  sauce: { name: 'Sauce Bottle', funny: true, blockMul: 0.5, desc: 'Throw sauce; victims slip', light: proj('bottle', 7, 22, 14, 0.6, 1.6, 150, 700, 2, { effect: ['slip', 2500] }), heavy: proj('bottle', 5, 22, 14, 0.6, 1.6, 200, 1600, 2, { count: 3, spread: 14, effect: ['slip', 2500] }) },
  sheep: { name: 'A Sheep', funny: true, blockMul: 0.5, desc: 'Ram! Or unleash it to distract', light: melee(7, 2.4, 100, 200, 800, 6), heavy: proj('sheep', 4, 13, 0, 1.0, 1.5, 250, 3500, 3, { effect: ['distract', 3000] }) },
  sheet: { name: 'Sheet of Paper', funny: true, blockMul: 0.5, desc: 'Paper slap; throw to blind', light: melee(6, 2.6, 120, 120, 450, 2), heavy: proj('sheet', 5, 18, 2, 0.9, 1.8, 150, 3000, 2, { effect: ['blind', 2500] }) },
  gsheet: { name: 'Google Sheet', funny: true, blockMul: 0.5, desc: 'Giant spreadsheet. #REF!', light: melee(9, 3, 130, 250, 800, 5), heavy: proj('gsheet', 15, 15, 0, 1.4, 1.6, 400, 2800, 5, { effect: ['sheets', 2000] }) },
  bowl: { name: 'Kitchen Bowl', funny: true, blockMul: 0.6, desc: 'Lob bowls at your enemy', light: proj('bowl', 7, 20, 16, 0.6, 1.8, 120, 650, 2), heavy: proj('bowl', 5, 20, 16, 0.6, 1.8, 200, 1500, 2, { count: 3, spread: 18 }) },
  boas: { name: 'Feather Boas (snakes!)', funny: true, blockMul: 0.6, desc: 'Homing snake; heavy lunge roots', light: proj('snake', 7, 20, 3, 0.6, 2.0, 150, 700, 2, { homing: 0.9 }), heavy: proj('snake', 10, 26, 2, 0.8, 1.6, 250, 2800, 3, { effect: ['root', 1200] }) },
  noodle: { name: 'Wet Noodle (penalty)', funny: true, penalty: true, blockMul: 0.5, desc: 'You misspelled it. Sad noodle.', light: melee(2, 2.8, 130, 150, 500, 1), heavy: melee(4, 3, 130, 300, 1000, 2) },
};

export const MAX_STEP_SPEED = 22; // anti-teleport clamp
