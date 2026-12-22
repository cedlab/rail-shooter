// =====================================================================
//  ARSENAL — caractéristiques des armes (fichier de données)
// =====================================================================
//  mag      : balles par chargeur (munitions de réserve illimitées)
//  interval : délai mini entre deux tirs en secondes (maintenir = rafale)
//  reload   : durée du rechargement (s)
//  dmg      : dégâts par balle / plomb (un robot de base a 1 PV, un lourd 6 ;
//             un point faible compte triple)
//  pellets  : plombs par tir (fusil à pompe)
//  spread   : dispersion [hanche, en visée] (radians)
//  falloff  : les dégâts baissent avec la distance
//  pierce   : la balle traverse jusqu'à N ennemis alignés
//  rocket   : tire une roquette explosive (rayon `radius`, dégâts `blast`)
//  adsFov   : champ de vision en visée (zoom) ; adsSens : sensibilité en visée
//  recoil   : recul de la caméra ; sound : son de tir
// =====================================================================
export const WEAPONS = [
  {
    id: 'blaster', name: 'BLASTER', short: 'BLAST', icon: '🔫',
    mag: 12, interval: 0.125, reload: 1.05, dmg: 1, pellets: 1, spread: [0.012, 0.0015],
    adsFov: 46, recoil: 0.012, sound: 'shot', color: '#29f0ff',
  },
  {
    id: 'smg', name: 'SULFATEUSE', short: 'SULFA', icon: '⚡',
    mag: 40, interval: 0.065, reload: 1.35, dmg: 0.55, pellets: 1, spread: [0.028, 0.012],
    adsFov: 50, recoil: 0.0055, sound: 'smg', color: '#ffe23a',
  },
  {
    id: 'shotgun', name: 'FUSIL À POMPE', short: 'POMPE', icon: '💥',
    mag: 6, interval: 0.6, reload: 1.7, dmg: 0.65, pellets: 9, spread: [0.075, 0.055], falloff: true,
    adsFov: 54, recoil: 0.045, sound: 'shotgun', color: '#ff8a2a',
  },
  {
    id: 'sniper', name: 'SNIPER', short: 'SNIPER', icon: '🎯',
    mag: 5, interval: 0.85, reload: 1.8, dmg: 12, pellets: 1, spread: [0.006, 0], pierce: 3,
    adsFov: 17, adsSens: 0.35, recoil: 0.05, sound: 'sniper', color: '#40ff70',
  },
  {
    id: 'rocket', name: 'LANCE-ROQUETTES', short: 'ROQUET.', icon: '🚀',
    mag: 3, interval: 0.8, reload: 2.1, dmg: 0, rocket: true, radius: 4.8, blast: 9, spread: [0.004, 0],
    adsFov: 46, recoil: 0.05, sound: 'rocket', color: '#ff2bd6',
  },
];
