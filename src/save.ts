/** Browser storage that never throws: with site data blocked the game still runs, it just forgets everything on reload. */
const memory = new Map<string, string>();

export const save = {
  get(key: string): string | null {
    try { return localStorage.getItem(key) ?? memory.get(key) ?? null; } catch { return memory.get(key) ?? null; }
  },
  set(key: string, value: string) {
    memory.set(key, value);
    try { localStorage.setItem(key, value); } catch { /* blocked or full: keep it for this visit */ }
  },
  json(key: string): any {
    try { return JSON.parse(this.get(key) ?? 'null'); } catch { return null; }
  },
};
