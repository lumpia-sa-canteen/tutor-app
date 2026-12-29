// the main menu background pictures, and how the random choice works

const THERESA_1 = '/resources/theresa1.jpg';
const THERESA_2 = '/resources/theresa2.jpg';
const PRIESTESS_1 = '/resources/priestess1.jpg';
const PRIESTESS_3 = '/resources/priestess3.jpg';

export const MENU_BG_IMAGES = [THERESA_1, THERESA_2, PRIESTESS_1, PRIESTESS_3];

// which part stays visible when cropped (upright phones override these in ParallaxScene.css)
export const MENU_BG_POSITIONS = {
  [THERESA_1]: 'var(--theresa1-pos, 24% 50%)',
  [THERESA_2]: 'var(--theresa2-pos, 30% 0%)',
  [PRIESTESS_1]: 'var(--priestess1-pos, 60% 0%)',
  [PRIESTESS_3]: 'var(--priestess3-pos, 20% 0%)',
};

// the pictures a visit can open with
const FIRST_PICTURES = [THERESA_1, PRIESTESS_1];
const STORAGE_KEY = 'menu-first-picture';

const randomOf = (list) => list[Math.floor(Math.random() * list.length)];

// first ever visit: random. After that: the other one from last time
export function pickVisitPicture() {
  let last = null;
  try {
    last = localStorage.getItem(STORAGE_KEY);
  } catch {
    // storage is blocked: fall back to random
  }
  if (!FIRST_PICTURES.includes(last)) return randomOf(FIRST_PICTURES);
  return FIRST_PICTURES.find((src) => src !== last);
}

export function rememberVisitPicture(src) {
  try {
    localStorage.setItem(STORAGE_KEY, src);
  } catch {
    // storage is blocked: the next visit is simply random
  }
}

// any picture except the ones listed
export function pickRandomPicture(exclude) {
  return randomOf(MENU_BG_IMAGES.filter((src) => !exclude.includes(src)));
}