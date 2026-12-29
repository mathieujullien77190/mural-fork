/** Page « Achats » : une ligne par produit, comme pour la table d'affleureuse, à la demande de l'utilisateur. Le détail est dans la page « Pièces ». Prix lus le 29 décembre 2026. */
import { BAR, barSticks, hardware, mdfSheets, PRICES, RIB, ribSticks, SHEET, sheetParts, SPARE, STRIP, stripSticks, woodScrews } from './summary.ts'
import { boxSheets } from './boxes.ts'
import { packSheets, packSticks } from './cuts.ts'
import { sheets as jigSheets } from './templates.ts'
import { BATTEN, KERF, MDF, type Layout } from './layout.ts'
import { HAND, hoses } from './hoses.ts'
import { mainLength, power } from './power.ts'

export const LINKS = {
  site: 'https://www.leroymerlin.fr/produits/',
  screw: 'https://www.leroymerlin.fr/produits/vis-acier-tete-fraisee-pozidriv-',
  thin: 'https://www.leroymerlin.fr/produits/panneau-contreplaque-peuplier-ep-3-mm-x-l-100-x-90-cm-82707644.html',
  bar: 'https://www.leroymerlin.fr/produits/chevron-sapin-traite-63x75-mm-longueur-3-m-choix-2-classe-2-70027881.html',
  strip: 'https://www.leroymerlin.fr/produits/lambourde-1-2-chevron-sapin-traite-38x63-mm-longueur-3-m-choix-2-classe-2-70028616.html',
  mdf: 'https://www.leroymerlin.fr/produits/panneau-de-construction-mdf-naturel-l-160-x-l-80-cm-ep-15-mm-70781830.html',
  rib: 'https://www.leroymerlin.fr/produits/tasseau-medium-mdf-rabote-10-x-40-mm-l-2-44-m-69017886.html',
  sheet: 'https://www.leroymerlin.fr/produits/panneau-de-construction-contreplaque-naturel-l-160-x-l-80-cm-ep-15-mm-70754215.html',
}
const amazon = (id: string) => `https://www.amazon.fr/dp/${id}`
/** `need` : ce qu'il faut ; `pack` : combien il y en a dans un lot ; `price` : le lot, absent s'il n'a pas été relevé. */
export interface Buy { group: string; name: string; need: number; unit?: string; product: string; shop: string; url?: string; pack: number; price?: number }
export const shopping = (l: Layout): Buy[] => {
  const h = hardware(l)
  const screws = woodScrews(l)
  const leroy = 'Leroy Merlin'
  // avec la dégauchisseuse, son trajet est le plus long des deux
  const tubes = Object.values(hoses(l, 0, true)).reduce((n, q) => n + Math.ceil(q.long / 500) / 2, 0)
  const wood = 'Bois'
  const metal = 'Visserie'
  const rest = 'Équipement'
  const power230 = 'Électricité'
  return [
    { group: wood, name: 'Chevrons 63 × 75, 3 m', need: packSticks(barSticks(l), BAR.length, BAR.extra).length + SPARE, product: 'Sapin traité, choix 2', shop: leroy, url: LINKS.bar, pack: 1, price: PRICES.bar },
    { group: wood, name: `Lambourdes ${BATTEN.raw.join(' × ')}, 3 m`, need: packSticks(stripSticks(), STRIP.length, STRIP.extra).length + SPARE, product: 'Sapin traité, choix 2', shop: leroy, url: LINKS.strip, pack: 1, price: PRICES.strip },
    { group: wood, name: 'Contreplaqué 15 mm, 160 × 80', need: packSheets(sheetParts(l), SHEET, SHEET.cut).length, product: 'Peuplier', shop: leroy, url: LINKS.sheet, pack: 1, price: SHEET.price },
    { group: wood, name: 'MDF 15 mm, 160 × 80', need: mdfSheets(l).length, product: 'MDF', shop: leroy, url: LINKS.mdf, pack: 1, price: MDF.price },
    { group: wood, name: 'Tasseaux MDF 10 × 40, 2,44 m', need: packSticks(ribSticks(l), RIB.length + KERF, KERF).length, product: 'MDF raboté', shop: leroy, url: LINKS.rib, pack: 1, price: RIB.price },
    { group: wood, name: 'Contreplaqué 3 mm, 400 × 320', need: boxSheets() + jigSheets().length, product: 'Peuplier, 100 × 90 cm : six feuilles par panneau, pour les boîtes et les gabarits', shop: leroy, url: LINKS.thin, pack: 6, price: 23.82 },
    { group: metal, name: 'Boulons M8 × 100', need: h.frame, product: 'Lun Fix, 1 kg, environ 22', shop: 'Amazon', url: amazon('B0CKNTXQ6B'), pack: 22, price: 4.56 },
    { group: metal, name: 'Écrous M8', need: h.nuts, product: 'Lun Fix, 1 kg, environ 220', shop: 'Amazon', url: amazon('B0C9JXLPY8'), pack: 220, price: 4.05 },
    { group: metal, name: 'Rondelles M8', need: h.washers, product: 'Noldar inox, lot de 500', shop: 'Amazon', url: amazon('B0C8CWZR9X'), pack: 500, price: 18.9 },
    { group: metal, name: 'Barres filetées M8, 1 m', need: h.rods, product: 'Lun Fix, lot de 10', shop: 'Amazon', url: amazon('B0C8JCTBZD'), pack: 10, price: 14.51 },
    { group: metal, name: 'Écrous frein M8', need: h.locknuts, product: 'Lot de 50', shop: 'Amazon', url: amazon('B0GXDSNTXH'), pack: 50, price: 8.99 },
    { group: metal, name: 'Inserts M8 × 20', need: h.inserts, product: 'Lot de 45, avec clé', shop: 'Amazon', url: amazon('B0FB3Z6GMQ'), pack: 45, price: 9.99 },
    { group: metal, name: 'Vis à bois 4 × 25', need: screws['4 × 25'], product: 'Spax cruciforme, boîte de 200', shop: 'Amazon', url: amazon('B0057WZDZS'), pack: 200, price: 8.14 },
    { group: metal, name: 'Vis à bois 4 × 40', need: screws['4 × 40'], product: 'Meister, seau de 500', shop: 'Amazon', url: amazon('B00DZFYC7Y'), pack: 500, price: 8.06 },
    { group: metal, name: 'Vis à bois 4 × 60', need: screws['4 × 60'], product: 'Standers Pozidriv, boîte de 100', shop: leroy, url: `${LINKS.screw}standers-4-x-l-60-mm-82231855.html`, pack: 100, price: 8.59 },
    { group: metal, name: 'Vis à bois 5 × 50', need: screws['5 × 50'], product: 'Standers Pozidriv, boîte de 80', shop: leroy, url: `${LINKS.screw}standers-5-x-l-50-mm-82231861.html`, pack: 80, price: 9.99 },
    { group: metal, name: 'Vis à bois 5 × 60', need: screws['5 × 60'], product: 'Standers Pozidriv, boîte de 70', shop: leroy, url: `${LINKS.screw}standers-5-x-l-60-mm-82231862.html`, pack: 70, price: 8.99 },
    { group: metal, name: 'Vis à bois 5 × 100', need: screws['5 × 100'], product: 'Spax Pozidriv, boîte de 80', shop: leroy, url: `${LINKS.screw}spax-5-x-l-100-mm-63283451.html`, pack: 80, price: 19.99 },
    { group: metal, name: 'Pieds réglables M10', need: h.feet, product: 'DAJAVE, lot de 16', shop: 'Amazon', url: amazon('B0FBFJY87G'), pack: 16, price: 22.16 },
    { group: metal, name: 'Rondelles larges M10, 30 mm', need: h.feet, product: 'Inox, lot de 30', shop: 'Amazon', url: amazon('B0HP8MRYNF'), pack: 30, price: 6.9 },
    { group: rest, name: 'Coulisses de 550 mm', need: l.chests.length, unit: 'paires', product: 'ToBeGreat, la paire', shop: 'Amazon', url: amazon('B0FSKRB7BX'), pack: 1, price: 23.71 },
    { group: rest, name: 'Lampes à pince', need: l.lamps.length, product: 'SKYLEO, col de cygne', shop: 'Amazon', url: amazon('B0D1FTG34T'), pack: 1, price: 27.07 },
    { group: rest, name: 'Aspirateur', need: 1, product: 'Kärcher WD 6 P S', shop: leroy, url: 'https://www.leroymerlin.fr/produits/aspirateur-de-chantier-eau-et-poussieres-karcher-wd6-p-s-28-kpa-30-l-classe-n-83744040.html', pack: 1, price: 182.77 },
    { group: rest, name: 'Tuyau souple de 35 mm', need: tubes + HAND / 1000, unit: 'm', product: 'Wessper, 20 m, 42 mm dehors', shop: 'Amazon', url: amazon('B08H2CL45Q'), pack: 20, price: 65.99 },
    { group: rest, name: 'Réduction de 64 mm vers le tuyau', need: 1, product: 'Kit de 4 manchons, 100 à 35 mm', shop: 'Amazon', url: amazon('B0B1CBSRZ8'), pack: 1, price: 12.99 },
    { group: rest, name: 'Raccord en Y pour tuyau', need: 1, product: 'Culotte PVC de 50, à garnir de ruban', shop: leroy, url: `${LINKS.site}culotte-de-branchement-45-en-pvc-a-coller-femelle-femelle-d-50-56178885.html`, pack: 1, price: 3.29 },
    { group: rest, name: 'Embouts de tuyau à étages', need: 5, product: 'De 25 à 42 mm, lot de 6', shop: 'Amazon', url: amazon('B0CKSJLMLG'), pack: 6, price: 9.99 },
    { group: rest, name: 'Colliers de tuyau, 32 à 50 mm', need: 14, product: 'Inox, lot de 10', shop: 'Amazon', url: amazon('B0D4LY9KXJ'), pack: 10, price: 8.99 },
    { group: rest, name: 'Équerre de 40 cm', need: 1, product: 'Dexter', shop: leroy, url: 'https://www.leroymerlin.fr/produits/equerre-dexter-40-cm-89124084.html', pack: 1, price: 12.99 },
    { group: rest, name: 'Mètre ruban de 5 m', need: 1, product: 'Dexter autobloquant', shop: leroy, url: `${LINKS.site}metre-ruban-autobloquant-5-m-dexter-85609116.html`, pack: 1, price: 3.99 },
    { group: rest, name: 'Télémètre laser de 20 m', need: 1, product: 'Dexter', shop: leroy, url: `${LINKS.site}telemetre-laser-20m-dexter-90835584.html`, pack: 1, price: 24.99 },
    { group: rest, name: 'Règle de 1 m', need: 1, product: 'Dexter, acier', shop: leroy, url: `${LINKS.site}regle-dexter-100-cm-75540766.html`, pack: 1, price: 10.99 },
    { group: power230, name: 'Multiprises de 4 à interrupteur', need: 2, product: 'Electraline 35480, 23 cm', shop: 'Amazon', url: amazon('B0FPR4ZCQX'), pack: 1, price: 15.99 },
    { group: power230, name: 'Prises simples à encastrer', need: h.sockets, product: 'Debflex Caly noires, lot de 4', shop: 'Amazon', url: amazon('B0GDWR2XGD'), pack: 4, price: 23.4 },
    { group: power230, name: 'Boîtes d’encastrement, 68 mm', need: h.sockets, product: 'Pour cloison sèche, 40 mm de profondeur, lot de 2', shop: leroy, url: `${LINKS.site}lot-de-2-boites-encastrement-simple-pour-cloison-seche-placo-68-mm-profondeur-40-mm-abs-ref-fwsacp12-1-goodies-domobip-67755360.html`, pack: 2, price: 7.99 },
    { group: power230, name: 'Groupe de 4 prises en saillie', need: 1, product: 'Miratic noir, 16 A', shop: 'Amazon', url: amazon('B0CYHW1HDF'), pack: 1, price: 12.29 },
    { group: power230, name: 'Boîte de dérivation étanche', need: 1, product: 'Legrand Plexo, 80 × 80', shop: 'Amazon', url: amazon('B00BBI02XU'), pack: 1, price: 5.6 },
    { group: power230, name: 'Câble 3G2,5 H07RN-F noir', need: mainLength(l), unit: 'm', product: 'Offgridtec, 15 m', shop: 'Amazon', url: amazon('B0GGTKC1Z9'), pack: 15, price: 49.1 },
    { group: power230, name: 'Serflex 300 × 4,8', need: power(l).ties.length, product: 'Donau Tech noirs, lot de 100', shop: 'Amazon', url: amazon('B07LDGTQ9M'), pack: 100, price: 3.79 },
  ]
}
export const lots = (b: Buy): number => Math.ceil(b.need / b.pack - 1e-9)
export const totalOf = (list: Buy[]): number => list.reduce((n, b) => n + (b.price ?? 0) * lots(b), 0)
const euros = (v: number) => `${v.toFixed(2).replace('.', ',')} €`
const count = (v: number) => String(v).replace('.', ',')
export const shoppingTable = (l: Layout): string => {
  const list = shopping(l)
  const row = (b: Buy) => {
    const n = lots(b)
    const text = `${b.product || '—'}${b.price && n > 1 ? ` : <b>en prendre ${n}</b>` : ''}`
    return `<div class="buy"><b>${b.name} (${count(b.need)}${b.unit ? ` ${b.unit}` : ''})</b><span>${b.url ? `<a href="${b.url}" target="_blank" rel="noopener">${text}</a>` : text}</span><span>${b.price ? euros(b.price * n) : '—'}</span><span>${b.shop}</span></div>`
  }
  const missing = list.filter((b) => !b.price).length
  const groups = [...new Set(list.map((b) => b.group))].map((g) => {
    const own = list.filter((b) => b.group === g)
    return `<h2>${g} : ${totalOf(own) ? euros(totalOf(own)) : 'pas de prix'}</h2>\n<div class="buy head"><span>Pièce</span><span>Produit</span><span>Prix</span><span>Où</span></div>\n${own.map(row).join('\n')}`
  })
  return `<p><b>Total des prix relevés : ${euros(totalOf(list))}</b>, lots complets, sans le port.${missing ? ` Il manque ${missing} prix : « — ».` : ''}</p>\n${groups.join('\n')}`
}
