'use strict';

function loadMaterials(json) { return json; }

function findMaterial(lib, id) {
  if (!lib) return null;
  const groups = ['filaments', 'ledStrips', 'powerSupplies', 'fasteners', 'plates'];
  for (const g of groups) {
    const arr = lib[g];
    if (Array.isArray(arr)) {
      const f = arr.find(x => x.id === id);
      if (f) return f;
    }
  }
  return null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { loadMaterials, findMaterial };
}
if (typeof window !== 'undefined') {
  window.KRAX = window.KRAX || {};
  window.KRAX.loadMaterials = loadMaterials;
  window.KRAX.findMaterial = findMaterial;
}