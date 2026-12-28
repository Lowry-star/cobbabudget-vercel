// When the signed-in person last did something, shared by every tab of this browser.
const KEY = "cobba:last-activity";

export function readActivity(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0; // Storage is blocked; the caller falls back to this tab's clock.
  }
}

export function writeActivity(time: number) {
  try {
    localStorage.setItem(KEY, String(time));
  } catch {
    // Storage is blocked; the caller keeps this tab's clock.
  }
}
