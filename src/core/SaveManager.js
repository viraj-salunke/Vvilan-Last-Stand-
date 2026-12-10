const SAVE_KEY = 'vvilan_last_stand_save_v1';
const SETTINGS_KEY = 'vvilan_last_stand_settings_v1';

export class SaveManager {
  static loadCampaign() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  static saveCampaign(state) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {}
  }

  static clearCampaign() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {}
  }

  static loadSettings() {
    const defaults = { sensitivity: 1.0, fov: 76, volume: 0.8, touchMode: 'auto', autoFire: false };
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return defaults;
      return { ...defaults, ...JSON.parse(raw) };
    } catch {
      return defaults;
    }
  }

  static saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {}
  }
}
