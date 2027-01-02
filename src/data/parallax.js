// how strong the parallax is (in percent), saved on the device so it is remembered next time.
// 0 = no movement, 100 = normal

const KEY = 'parallax'

export const PARALLAX_MIN = 0
export const PARALLAX_MAX = 150
export const PARALLAX_DEFAULT = 100

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    const v = Number(raw)
    if (raw !== null && v >= PARALLAX_MIN && v <= PARALLAX_MAX) return v
  } catch {
    // storage not available, use the default
  }
  return PARALLAX_DEFAULT
}

// kept in memory too, because the parallax hook reads it on every frame
let current = load()

export const getParallax = () => current

export function saveParallax(v) {
  current = v
  try {
    localStorage.setItem(KEY, String(v))
  } catch {
    // storage not available, the setting just won't be remembered
  }
}