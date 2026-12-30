// the "Show Hints" setting, remembered on this device. Hints are on until the user says No.
const KEY = 'show-hints'

export function loadShowHints() {
  try {
    return localStorage.getItem(KEY) !== 'no'
  } catch {
    return true
  }
}

export function saveShowHints(show) {
  try {
    localStorage.setItem(KEY, show ? 'yes' : 'no')
  } catch {
    /* storage not allowed: hints stay on */
  }
}