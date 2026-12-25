// Pure appearance data. Rage 1 hub landmarks, not battle loadouts or unlocks.
// Each theme remains available at every Hall level; old saves keep the classic look.
export const KINGDOMS = {
  classic: { name: 'Classic Rage Hall', hero: 'dacius', desc: 'The original red-roofed timber stronghold.', wall: '#bd9166', roof: '#bd3d2d', trim: '#e5c078', door: '#694326', stone: '#9f9588', grass: null, outer: null, haze: null, form: 'classic' },
  dacius: { name: 'Dacius · Garden Kingdom', hero: 'dacius', desc: 'A grassy round-door hillside home grows into a garden citadel.', wall: '#c9b08a', roof: '#579c41', trim: '#f0c763', door: '#2d8249', stone: '#918a73', grass: ['#81bf56','#73ad4c'], outer: ['#4f8238','#598c3e'], haze: '#90bda2', form: 'garden' },
  twobeard: { name: 'Twobeard · Swamp Kingdom', hero: 'twobeard', desc: 'Moss roofs, stilt huts, boardwalks and a fishpond stronghold.', wall: '#947044', roof: '#426a38', trim: '#9fd38a', door: '#5b4029', stone: '#6f7963', grass: ['#65864a','#59783f'], outer: ['#3d6438','#456b36'], haze: '#7f9e8d', form: 'swamp' },
  wheresscuba: { name: 'Wheresscuba · Coastal Kingdom', hero: 'wheresscuba', desc: 'A sunny beach shack grows into a blue-roofed coastal fortress.', wall: '#e3c69b', roof: '#c9ac67', trim: '#fff1d2', door: '#2b7497', stone: '#b7a27f', grass: ['#e2cc97','#d8bd83'], outer: ['#b7a36c','#c5af7b'], haze: '#98c9d9', form: 'beach' },
  barnold: { name: 'Barnold · Grand Hall Kingdom', hero: 'barnold', desc: 'Red brick, white columns and a proud clock tower.', wall: '#ae5039', roof: '#713c32', trim: '#fff0d8', door: '#70472b', stone: '#b2a69a', grass: ['#80b658','#75ac4e'], outer: ['#4f853d','#5d9044'], haze: '#94b5a1', form: 'hall' },
  thrillhouse: { name: 'Thrillhouse · Frost Castle', hero: 'thrillhouse', desc: 'An icy silver castle with lavender roofs and friendly emerald lights.', wall: '#e0e4ee', roof: '#746aa9', trim: '#a5edda', door: '#4e6483', stone: '#a3afc2', grass: ['#dce6ed','#cedce7'], outer: ['#a5bccb','#b1c6d2'], haze: '#b1c6de', form: 'castle' },
  bbear: { name: 'BBear · Trail Kingdom', hero: 'bbear', desc: 'Golden California hills, a red-roofed art cabin and colorful poppies.', wall: '#b47b4a', roof: '#c95435', trim: '#f6d16b', door: '#39805c', stone: '#ac9270', grass: ['#cbb866','#d7c475'], outer: ['#b3a052','#c0ad60'], haze: '#d5c49a', form: 'trail' },
};
export const KINGDOM_ORDER = Object.keys(KINGDOMS);
export const kingdomId = id => Object.hasOwn(KINGDOMS, id) ? id : 'classic';
export const kingdomOf = id => KINGDOMS[kingdomId(id)];

// Each level has a distinct silhouette/detail, not just a different roof colour.
export const HALL_STAGES = [
  ['Homestead', 'A small champion home and working roof defense.'],
  ['Gatehouse', 'A raised entry and a pair of lantern posts.'],
  ['Watch House', 'A rear watchtower and taller roof.'],
  ['Manor', 'Side wings and a second row of windows.'],
  ['Great Hall', 'A grand entry, broad steps and taller side wings.'],
  ['Fortified Court', 'A front guard tower and ceremonial banner.'],
  ['Rage Keep', 'Twin guard towers and a fortified stone court.'],
  ['Royal Keep', 'Higher walls, roof balcony and gem lanterns.'],
  ['Royal Palace', 'A third floor of lit windows and ornate upper cornice.'],
  ['Crown Citadel', 'A tower crown and monumental stairs.'],
  ['Void Gate', 'A tall Void crystal on the rear watchtower.'],
  ['Void Bastion', 'Crystal-fin towers and reinforced side walls.'],
  ['Astral Keep', 'A second pair of crystal spires and an astral crest.'],
  ['Star Palace', 'Four taller spires and a gold-and-crystal crown.'],
  ['Eternal Citadel', 'A final central star crown and fully fortified court.'],
];
export const hallStage = lv => HALL_STAGES[Math.max(0, Math.min(14, Math.floor(lv || 1) - 1))];
// Shared geometry for the painted roof plinth and its live turret, so it never floats.
export const hallBody = lv => 27 + lv * 3.2 + (lv >= 4 ? 7 : 0) + (lv >= 9 ? 6 : 0);
export const hallDeck = lv => hallBody(lv) + 24;
export const hallFlag = lv => hallDeck(lv) + 16;
