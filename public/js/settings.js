// Réglages persistants (localStorage) + disposition des boutons tactiles
const KEY = 'robostrike.settings.v1';

export const DEFAULT_LAYOUT = {
  // x, y : position du centre en fraction de la zone sûre ; s : échelle propre au bouton
  cover: { x: 0.09, y: 0.72, s: 1 },
  fire: { x: 0.88, y: 0.66, s: 1 },
  fire2: { x: 0.1, y: 0.36, s: 1 },
  ads: { x: 0.745, y: 0.84, s: 1 },
  reload: { x: 0.735, y: 0.52, s: 1 },
  grenade: { x: 0.94, y: 0.31, s: 1 },
};
export const BASE_SIZE = { cover: 96, fire: 108, fire2: 84, ads: 66, reload: 60, grenade: 60 };

export const DEFAULTS = {
  sensitivity: 1.0,     // visée tactile
  mouseSensitivity: 1.0,
  adsSensitivity: 0.6,  // multiplicateur en visée
  aimAssist: true,
  aimAssistStrength: 0.55,
  tapFire: true,        // toucher l'écran = tirer à cet endroit
  leftFire: true,       // second bouton FEU sous le pouce gauche
  autoFire: false,
  autoReload: true,
  invertY: false,
  adsToggle: true,      // bouton VISER : bascule (sinon maintien)
  buttonScale: 1.0,
  buttonOpacity: 0.85,
  sfxVolume: 0.8,
  musicVolume: 0.5,
  quality: 'auto',      // auto | high | low
  showFps: false,
  touchControls: 'auto',// auto | on | off
  layout: DEFAULT_LAYOUT,
};

export class Settings {
  constructor() {
    this.v = structuredClone(DEFAULTS);
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        Object.assign(this.v, saved);
        this.v.layout = { ...structuredClone(DEFAULT_LAYOUT), ...(saved.layout || {}) };
      }
    } catch (e) { /* stockage indisponible : valeurs par défaut */ }
    this.listeners = [];
  }
  get(k) { return this.v[k]; }
  set(k, val) { this.v[k] = val; this.save(); this.listeners.forEach((f) => f(k, val)); }
  onChange(f) { this.listeners.push(f); }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.v)); } catch (e) { /* ignore */ } }
  reset() {
    this.v = structuredClone(DEFAULTS); this.save();
    for (const k of Object.keys(this.v)) this.listeners.forEach((f) => f(k, this.v[k]));
  }
  resetLayout() { this.set('layout', structuredClone(DEFAULT_LAYOUT)); }
}

/** Champs du formulaire de réglages */
export const FIELDS = [
  { k: 'sensitivity', label: 'Sensibilité visée (tactile)', type: 'range', min: 0.2, max: 3, step: 0.05 },
  { k: 'mouseSensitivity', label: 'Sensibilité souris', type: 'range', min: 0.2, max: 3, step: 0.05 },
  { k: 'adsSensitivity', label: 'Sensibilité en mode VISER', type: 'range', min: 0.2, max: 1.2, step: 0.05 },
  { k: 'aimAssist', label: 'Aide à la visée', type: 'toggle' },
  { k: 'aimAssistStrength', label: "Force de l'aide à la visée", type: 'range', min: 0.1, max: 0.9, step: 0.05 },
  { k: 'tapFire', label: 'Toucher l’écran pour tirer', type: 'toggle' },
  { k: 'leftFire', label: 'Bouton FEU à gauche', type: 'toggle' },
  { k: 'autoFire', label: 'Tir automatique sur ennemi', type: 'toggle' },
  { k: 'autoReload', label: 'Rechargement auto (chargeur vide)', type: 'toggle' },
  { k: 'invertY', label: 'Inverser l’axe vertical', type: 'toggle' },
  { k: 'adsToggle', label: 'VISER : appui = bascule', type: 'toggle' },
  { k: 'buttonScale', label: 'Taille des boutons', type: 'range', min: 0.6, max: 1.6, step: 0.05 },
  { k: 'buttonOpacity', label: 'Opacité des boutons', type: 'range', min: 0.3, max: 1, step: 0.05 },
  { k: 'sfxVolume', label: 'Volume effets', type: 'range', min: 0, max: 1, step: 0.05 },
  { k: 'musicVolume', label: 'Volume musique', type: 'range', min: 0, max: 1, step: 0.05 },
  { k: 'quality', label: 'Qualité graphique', type: 'select', options: [['auto', 'Auto (60 fps)'], ['high', 'Haute'], ['low', 'Basse']] },
  { k: 'touchControls', label: 'Commandes tactiles', type: 'select', options: [['auto', 'Auto'], ['on', 'Toujours'], ['off', 'Jamais']] },
  { k: 'showFps', label: 'Afficher les FPS', type: 'toggle' },
];

export function buildSettingsForm(container, settings, onAny) {
  container.innerHTML = '';
  for (const f of FIELDS) {
    const row = document.createElement('div'); row.className = 'set-row';
    const id = 'set-' + f.k;
    const label = document.createElement('label'); label.htmlFor = id; label.textContent = f.label; row.appendChild(label);
    let input;
    if (f.type === 'range') {
      input = document.createElement('input'); input.type = 'range'; input.min = f.min; input.max = f.max; input.step = f.step; input.value = settings.get(f.k);
      const out = document.createElement('output'); out.textContent = Number(settings.get(f.k)).toFixed(2);
      input.addEventListener('input', () => { out.textContent = Number(input.value).toFixed(2); settings.set(f.k, Number(input.value)); onAny && onAny(f.k); });
      row.appendChild(input); row.appendChild(out);
    } else if (f.type === 'toggle') {
      input = document.createElement('input'); input.type = 'checkbox'; input.className = 'toggle'; input.checked = !!settings.get(f.k);
      input.addEventListener('change', () => { settings.set(f.k, input.checked); onAny && onAny(f.k); });
      row.appendChild(input);
    } else if (f.type === 'select') {
      input = document.createElement('select');
      for (const [v, t] of f.options) { const o = document.createElement('option'); o.value = v; o.textContent = t; input.appendChild(o); }
      input.value = settings.get(f.k);
      input.addEventListener('change', () => { settings.set(f.k, input.value); onAny && onAny(f.k); });
      row.appendChild(input);
    }
    input.id = id;
    container.appendChild(row);
  }
}
