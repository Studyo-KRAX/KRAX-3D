'use strict';

const DEFAULT_CONFIG = require('../config/cost-config.json');

function num(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : (fallback === undefined ? 0 : fallback);
}

function deepMerge(base, over) {
  if (!over || typeof over !== 'object') return base;
  const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
  Object.keys(over).forEach(k => {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) &&
        base && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      out[k] = deepMerge(base[k], over[k]);
    } else {
      out[k] = over[k];
    }
  });
  return out;
}

function estimateGram(input, cfg) {
  const d = input || {};
  const geo = d.geometry || {};
  const charCount = Math.max(1, num(d.charCount, geo.charCount, 1));
  const perimeterCm = num(geo.perimeterCm, d.perimeterCm, 0);
  const areaCm2 = num(geo.areaCm2, d.areaCm2, 0);
  const depthMm = num(d.depthMm, 80);
  const wallMm = num(d.wallMm, 3);
  const faceMm = num(d.faceMm, 2);
  const baseThickMm = num(d.baseThickMm, 0);
  const acrylicThickMm = num(d.acrylicThickMm, 0);
  const density = num(cfg.filament.densities && cfg.filament.densities[d.filamentType],
                      cfg.filament.densities && cfg.filament.densities[cfg.filament.defaultType], 1.24);
  const wallVol = perimeterCm * (depthMm / 10) * (wallMm / 10);
  const capVol = areaCm2 * (faceMm / 10);
  const baseVol = areaCm2 * (baseThickMm / 10);
  const acrylicVol = areaCm2 * (acrylicThickMm / 10);
  let net = wallVol + capVol + baseVol + acrylicVol;
  if (d.belt) net += (num(d.widthCm, 30) * 10 * 6 * wallMm) / 1000;
  if (d.drawBridge) net += charCount * 2.4 * (wallMm / 10);
  const clearance = 1 + Math.max(0, num(d.clearanceMm, 0));
  let grams = Math.round(net * density * clearance);
  if (d.printOrder === 'object') grams = Math.round(grams * 1.03);
  return Math.max(1, grams);
}

function estimateHours(grams, platesPerSet, cfg) {
  const flowRate = num(cfg.electric.flowRate, 120);
  const layerH = num(cfg.electric.layerHeight, 0.2);
  const h = (grams / Math.max(1, flowRate)) * (0.2 / Math.max(0.08, layerH));
  return Number((h + platesPerSet * 0.35).toFixed(2));
}

function calcCost(input, configOverride) {
  const cfg = deepMerge(DEFAULT_CONFIG, configOverride || {});
  const d = input || {};
  const geo = d.geometry || {};

  const charCount = Math.max(1, num(d.charCount, geo.charCount, 1));
  const perimeterCm = num(geo.perimeterCm, d.perimeterCm, 0);
  const areaCm2 = num(geo.areaCm2, d.areaCm2, 0);
  const qty = Math.max(1, num(d.qty, 1));
  const heightCm = num(d.heightCm, 30);
  const widthCm = num(d.widthCm, 30);
  const depthMm = num(d.depthMm, 80);
  const wallMm = num(d.wallMm, 3);
  const faceMm = num(d.faceMm, 2);
  const filamentType = d.filamentType || cfg.filament.defaultType;

  const wasteRate = num(d.wasteRate, cfg.filament.wasteRate, 0.08);
  const filPricePerKg = num(d.filPricePerKg, cfg.filament.defaultPricePerKg, 650);
  const netGramPerSet = num(d.netGramPerSet, 0) || estimateGram(d, cfg);
  const hoursPerSet = num(d.hoursPerSet, 0) || estimateHours(netGramPerSet, 1, cfg);

  const filamentBase = (netGramPerSet / 1000) * filPricePerKg;        // gram -> kg
  const fireCost = filamentBase * wasteRate;                           // fire / hata payı
  const cFil = filamentBase;                                          // filament (fire hariç, fire ayrı satır)

  const kwhPrice = num(d.kwhPrice, cfg.electric.kwhPrice, 4.2);
  const printerWatt = num(d.printerWatt, cfg.electric.printerWatt, 180);
  const cElec = (printerWatt * hoursPerSet / 1000) * kwhPrice;

  const ovenWatt = num(d.ovenWatt, cfg.annealing.ovenWatt, 1200);
  const ovenHours = num(d.ovenHours, cfg.annealing.hours, 0);
  const ovenBatch = Math.max(1, num(d.ovenBatch, cfg.annealing.batch, 4));
  const cOven = ovenHours > 0 ? ((ovenWatt * ovenHours) / 1000 * kwhPrice) / ovenBatch : 0;

  const amortHourly = num(d.amortHourly, cfg.amortization.hourly, 18);
  const cAmort = hoursPerSet * amortHourly;

  const maintenanceHourly = num(d.maintenanceHourly, 6);
  const cMaint = hoursPerSet * maintenanceHourly;

  const monthlyFixed = num(d.monthlyFixed, cfg.fixedCost.monthly, 12000);
  const workDays = num(d.workDaysPerMonth, cfg.fixedCost.workDaysPerMonth, 22);
  const hoursPerDay = num(d.hoursPerDay, cfg.fixedCost.hoursPerDay, 10);
  const monthlyHours = workDays * hoursPerDay;
  const fixedShare = monthlyHours > 0 ? (monthlyFixed / monthlyHours) * hoursPerSet : 0;

  const finishingMin = num(d.finishingMinutesPerUnit, cfg.labor.finishingMinutesPerUnit, 5);
  const prepMin = num(d.prepMinutesPerOrder, cfg.labor.prepMinutesPerOrder, 10);
  const laborHourly = num(d.laborHourly, cfg.labor.hourlyRate, 350);
  const laborMinutes = finishingMin * charCount + prepMin;
  const cLabor = (laborMinutes / 60) * laborHourly;

  const desiRate = num(d.desiRate, cfg.packaging.desiRate, 14);
  const baseFee = num(d.shipBaseFee, cfg.packaging.baseFee, 45);
  const desi = Math.max(1, Math.ceil(((widthCm + 6) * (heightCm + 6) * ((depthMm / 10) + 4)) / 3000));
  const cShip = desi * desiRate + baseFee;

  const annealingCost = cOven;

  const commissionRate = num(d.commissionRate, cfg.commission.rate, 0);
  const commissionEnabled = (d.commissionEnabled !== undefined) ? !!d.commissionEnabled : !!cfg.commission.enabled;
  // commission handled in sale side; cost line optional (repo adds as cost of sale). We add as cost line only if enabled.
  const cCommissionCost = commissionEnabled && commissionRate > 0 ? 0 : 0;

  const purgeRate = num(d.purgeRate, cfg.purge.rate, 0.07);
  const cPurge = filamentBase * purgeRate;

  // LED
  const ledType = d.ledType || 'none';
  const ledEnabled = ledType !== 'none';
  const ledFireRate = num(d.ledFireRate, cfg.led.fireRate, 0.05);
  const ledStripPricePerM = num(d.ledStripPricePerM, cfg.led.stripPricePerM, 45);
  const ledLengthM = num(d.ledLengthM, 0) || (perimeterCm / 100);
  const cLedStrip = ledEnabled ? ledLengthM * ledStripPricePerM * (1 + ledFireRate) : 0;

  const ledTotalWatt = num(d.ledTotalWatt, 0) || (ledEnabled ? num(d.ledModuleCount, 0) * num(cfg.led.wattEach, 0.6) : 0);
  const ledModuleCount = num(d.ledModuleCount, 0) || (ledEnabled ? Math.max(charCount, Math.round((charCount * heightCm * 2.65) / Math.max(4, num(d.ledSpacingCm, cfg.led.spacingCm, 6)))) : 0);
  const psuPricePerW = num(d.psuPricePerW, cfg.led.psuPricePerW, 1.8);
  const psuReserve = num(d.psuReserve, cfg.led.psuReserve, 1.25);
  const cLedPsu = ledEnabled ? ledTotalWatt * psuPricePerW * psuReserve : 0;

  const moduleUnitPrice = num(d.moduleUnitPrice, cfg.led.moduleUnitPrice, 35);
  const cLedModule = ledEnabled ? ledModuleCount * moduleUnitPrice : 0;

  // Mount
  const mountLaborMinutes = num(d.mountLaborMinutes, cfg.mount.laborMinutes, 15);
  const mountLaborHourly = num(d.mountLaborHourly, cfg.mount.hourlyRate, 250);
  const cMountLabor = (mountLaborMinutes / 60) * mountLaborHourly;

  const hw = cfg.mount.hardware || {};
  const screwCount = num(d.screwCount, 4);
  const dowelCount = num(d.dowelCount, 4);
  const clipCount = num(d.clipCount, 0);
  const hangerCount = num(d.hangerCount, 0);
  const mountHardwareCost = num(d.mountHardwareCost, 0) || (
    screwCount * num(d.screwPrice, hw.screw, 1.5) +
    dowelCount * num(d.dowelPrice, hw.dowel, 0.8) +
    clipCount * num(d.clipPrice, hw.clip, 2.5) +
    hangerCount * num(d.hangerPrice, hw.hanger, 6)
  );
  const cMountHardware = mountHardwareCost;

  // Plates
  const frontCfg = cfg.plates.front || {};
  const backCfg = cfg.plates.back || {};
  const areaM2 = areaCm2 / 10000;
  const capMaterial = d.capMaterial || 'akrilik';
  const frontFactor = (frontCfg.materialFactor && frontCfg.materialFactor[capMaterial]) || 1;
  const frontFire = num(d.frontFireRate, frontCfg.fireRate, 0.12);
  const frontPricePerM2 = num(d.frontPricePerM2, frontCfg.pricePerM2, 900);
  const frontCutFee = num(d.frontCutFee, frontCfg.cutFee, 30);
  const hasFrontPlate = d.frontPlate !== false;
  const cFrontPlate = hasFrontPlate
    ? (areaM2 * frontPricePerM2 * (1 + frontFire) * frontFactor + frontCutFee) : 0;

  const backPricePerM2 = num(d.backPricePerM2, backCfg.pricePerM2, 600);
  const backCutFee = num(d.backCutFee, backCfg.cutFee, 25);
  const channelCost = num(d.channelCost, backCfg.channelCost, 40);
  const hasBackPlate = !!d.backPlate;
  const cBackPlate = hasBackPlate
    ? (areaM2 * backPricePerM2 + backCutFee + (d.backChannel ? channelCost : 0)) : 0;

  // Design pay
  const designMinutes = num(d.designMinutes, cfg.design.minutes, 0);
  const designHourly = num(d.designHourly, cfg.design.hourlyRate, 400);
  const cDesign = (designMinutes / 60) * designHourly;

  // Cost lines array
  const lines = [];
  const add = (key, label, amount, group) => lines.push({ key, label, amount: Number((amount || 0).toFixed(2)), group });

  add('filament', 'Filament maliyeti', cFil, 'base');
  add('fire', 'Fire / hata payı', fireCost, 'base');
  add('purge', 'Destek / Purge', cPurge, 'base');
  add('electric', 'Elektrik (kW × kWh × saat)', cElec, 'base');
  add('amort', 'Yazıcı amortismanı', cAmort, 'base');
  add('maint', 'Bakım / nozul', cMaint, 'base');
  add('fixedShare', 'Sabit gider payı (Bağkur/muhasebe)', fixedShare, 'base');
  add('labor', 'Emek (son işlem + hazırlık)', cLabor, 'base');
  add('ship', 'Paketleme + kargo', cShip, 'base');
  add('anneal', 'Tavlama (enerji + işçilik + parti)', annealingCost, 'base');
  add('ledStrip', 'LED şerit', cLedStrip, 'base');
  const commissionLine = { key:'commission', label:'Komisyon (opsiyonel)', amount:0, group:'base' };
  lines.push(commissionLine);

  // extra (14-20)
  add('ledPsu', 'LED güç kaynağı (×1,25 rezerv)', cLedPsu, 'extra');
  add('ledModule', 'LED modülü / kablolama', cLedModule, 'extra');
  add('mountHw', 'Montaj donanımı (vida+dübel+klips+askı)', cMountHardware, 'extra');
  add('mountLabor', 'Montaj işçiliği', cMountLabor, 'extra');
  add('frontPlate', 'Ön plaka', cFrontPlate, 'extra');
  add('backPlate', 'Arka plaka (+conta kanalı)', cBackPlate, 'extra');
  add('design', 'Tasarım payı', cDesign, 'extra');

  const subtotal = lines.filter(l => l.group === 'base').reduce((s, l) => s + l.amount, 0);
  const extras = lines.filter(l => l.group === 'extra').reduce((s, l) => s + l.amount, 0);
  const totalCost = subtotal + extras;
  const overheadRate = num(d.overheadRate, cfg.overhead.rate, 0.10);
  const overhead = subtotal * overheadRate;
  add('overhead', 'Genel Gider (Overhead)', overhead, 'overhead');
  const profitLine = { key:'profit', label:'Kâr marjı (satış fiyatı içinde)', amount:0, group:'profit' };
  lines.push(profitLine);

  const realCost = totalCost + overhead;

  const margin = num(d.margin, cfg.marginDefault, 0.45);
  const marginSafe = Math.min(0.95, Math.max(0, margin));
  const salePrice = realCost / (1 - marginSafe);   // Kâr marjı, markup değil

  const discountRate = num(d.discountRate, cfg.discount.rate, 0);
  const saleAfterDisc = salePrice * (1 - discountRate);
  const finalSale = saleAfterDisc;

  const vatRate = num(d.vatRate, cfg.vatRate, 0.20);
  const vat = finalSale * vatRate;
  const customerPrice = finalSale + vat;

  // Komisyon ve kâr satırlarını satış fiyatı belirlendikten sonra doldur
  const unitCommission = finalSale * (commissionEnabled ? commissionRate : 0);
  commissionLine.amount = Number((commissionEnabled && commissionRate > 0 ? unitCommission * qty : 0).toFixed(2));
  profitLine.amount = Number((finalSale - realCost).toFixed(2));

  // commission on sale side
  const netRevenue = finalSale * qty;
  const netProfit = netRevenue - (realCost * qty) - (unitCommission * qty);
  const marginPct = netRevenue > 0 ? (netProfit / netRevenue) * 100 : 0;

  const currency = d.currency || cfg.currency.default || 'TL';
  const usdRate = num(d.usdRate, cfg.currency.usdRate, 35.5);
  const eurRate = num(d.eurRate, cfg.currency.eurRate, 38.2);
  const fmt = (v) => {
    if (currency === 'USD') return '$' + (v / usdRate).toFixed(2);
    if (currency === 'EUR') return '€' + (v / eurRate).toFixed(2);
    return Math.round(v).toLocaleString('tr-TR') + ' ₺';
  };

  const filamentOnlyRatio = realCost > 0 ? (filamentBase * (1 + wasteRate)) / realCost : 0;

  return {
    config: cfg,
    inputs: { charCount, perimeterCm, areaCm2, qty, netGramPerSet, hoursPerSet },
    lines,
    subtotal: Number(subtotal.toFixed(2)),
    extras: Number(extras.toFixed(2)),
    totalCost: Number(totalCost.toFixed(2)),
    overhead: Number(overhead.toFixed(2)),
    realCost: Number(realCost.toFixed(2)),
    margin: marginSafe,
    salePrice: Number(finalSale.toFixed(2)),
    vat: Number(vat.toFixed(2)),
    customerPrice: Number(customerPrice.toFixed(2)),
    unitCommission: Number(unitCommission.toFixed(2)),
    netProfit: Number(netProfit.toFixed(2)),
    marginPct: Number(marginPct.toFixed(2)),
    desi,
    filamentOnlyCost: Number((filamentBase * (1 + wasteRate)).toFixed(2)),
    filamentOnlyRatio: Number(filamentOnlyRatio.toFixed(3)),
    fmt,
    currency
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { calcCost, DEFAULT_CONFIG, estimateGram, estimateHours };
}
if (typeof window !== 'undefined') {
  window.KRAX = window.KRAX || {};
  window.KRAX.calcCost = calcCost;
  window.KRAX.DEFAULT_CONFIG = DEFAULT_CONFIG;
}
