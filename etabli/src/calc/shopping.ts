/** Page « Achats » : une ligne par produit, comme pour la table d'affleureuse, à la demande de l'utilisateur. Le détail est dans la page « Pièces ». Prix lus du 29 décembre 2026 au 2 janvier 2027. */
import { CLAMPS, PRESSES } from './clamp-rack.ts'
import { DRILL_CLAMP } from './drill-clamps.ts'
import { BAR, barSticks, hardware, mdfSheets, PRICES, RIB, plySheets, ribBars, SHEET, SPARE, STRIP, stripSticks, woodScrews } from './summary.ts'
import { packSticks } from './cuts.ts'
import { BATTEN, KERF, MDF, type Layout } from './layout.ts'
import { HOSE_ROLL, hoseCuts } from './separator.ts'
import { mainLength, power } from './power.ts'
import { woodRack } from './wood-rack.ts'

export const LINKS = {
  site: 'https://www.leroymerlin.fr/produits/',
  screw: 'https://www.leroymerlin.fr/produits/vis-acier-tete-fraisee-pozidriv-',
  bar: 'https://www.leroymerlin.fr/produits/chevron-sapin-epicea-traite-63-x-75-mm-longueur-3-m-choix-2-classe-2-67006415.html',
  strip: 'https://www.leroymerlin.fr/produits/lambourde-1-2-chevron-sapin-epicea-traite-38x63-mm-long-3-m-chx-2-classe-2-67006443.html',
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
  const tubes = hoseCuts(l).reduce((n, c) => n + c.length, 0) / 1000
  const wood = 'Bois'
  const metal = 'Visserie'
  const rest = 'Équipement'
  const power230 = 'Électricité'
  return [
    { group: wood, name: 'Chevrons 63 × 75, 3 m', need: packSticks(barSticks(l), BAR.length, BAR.extra).length + SPARE, product: 'Sapin traité, choix 2', shop: leroy, url: LINKS.bar, pack: 1, price: PRICES.bar },
    { group: wood, name: `Lambourdes ${BATTEN.raw.join(' × ')}, 3 m`, need: packSticks(stripSticks(), STRIP.length, STRIP.extra).length + SPARE, product: 'Sapin traité, choix 2', shop: leroy, url: LINKS.strip, pack: 1, price: PRICES.strip },
    { group: wood, name: 'Contreplaqué 15 mm, 160 × 80', need: plySheets(l).length, product: 'Peuplier', shop: leroy, url: LINKS.sheet, pack: 1, price: SHEET.price },
    { group: wood, name: 'MDF 15 mm, 160 × 80', need: mdfSheets(l).length, product: 'MDF', shop: leroy, url: LINKS.mdf, pack: 1, price: MDF.price },
    { group: wood, name: 'Tasseaux MDF 10 × 40, 2,44 m', need: ribBars(l).length, product: 'MDF raboté', shop: leroy, url: LINKS.rib, pack: 1, price: RIB.price },
    { group: metal, name: 'Boulons M8 × 100', need: h.frame, product: 'Lun Fix, 1 kg, environ 22', shop: 'Amazon', url: amazon('B0CKNTXQ6B'), pack: 22, price: 4.56 },
    { group: metal, name: 'Écrous M8', need: h.nuts + 3, product: 'Lun Fix, 1 kg, environ 220', shop: 'Amazon', url: amazon('B0C9JXLPY8'), pack: 220, price: 4.05 },
    { group: metal, name: 'Rondelles M8', need: h.washers + 10, product: 'Noldar inox, lot de 500', shop: 'Amazon', url: amazon('B0C8CWZR9X'), pack: 500, price: 18.9 },
    { group: metal, name: 'Vis M8 × 120, filetées jusqu’à la tête', need: h.level + 3, product: 'ProRaje inox A2, DIN 933, lot de 10', shop: 'Amazon', url: amazon('B0GFN1Y11V'), pack: 10, price: 11.99 },
    { group: metal, name: 'Écrous frein M8', need: h.locknuts, product: 'Lot de 50', shop: 'Amazon', url: amazon('B0GXDSNTXH'), pack: 50, price: 8.99 },
    { group: metal, name: 'Inserts M8 × 20', need: h.inserts, product: 'Lot de 45, avec clé', shop: 'Amazon', url: amazon('B0FB3Z6GMQ'), pack: 45, price: 9.99 },
    { group: metal, name: `Tiges filetées M8 × ${DRILL_CLAMP.rod}`, need: 4, product: 'Lot de 7', shop: 'Amazon', url: amazon('B0HDK2ZWJX'), pack: 7, price: 9.76 },
    { group: metal, name: 'Molettes M8 en étoile, percées de part en part', need: 4, product: '38 mm, lot de 8', shop: 'Amazon', url: amazon('B0H2HP189M'), pack: 8, price: 6.92 },
    { group: metal, name: 'Vis à bois 4 × 25', need: screws['4 × 25'], product: 'Spax Pozidriv, boîte de 200', shop: 'Amazon', url: amazon('B0057WZDZS'), pack: 200, price: 8.14 },
    { group: metal, name: 'Vis à bois 4 × 40', need: screws['4 × 40'], product: 'Meister, seau de 500', shop: 'Amazon', url: amazon('B00DZFYC7Y'), pack: 500, price: 8.06 },
    { group: metal, name: 'Vis à bois 4 × 60', need: screws['4 × 60'], product: 'Standers Pozidriv, boîte de 100', shop: leroy, url: `${LINKS.screw}standers-4-x-l-60-mm-82231855.html`, pack: 100, price: 8.59 },
    { group: metal, name: 'Vis à bois 5 × 50', need: screws['5 × 50'], product: 'Standers Pozidriv, boîte de 80', shop: leroy, url: `${LINKS.screw}standers-5-x-l-50-mm-82231861.html`, pack: 80, price: 9.99 },
    { group: metal, name: 'Vis à bois 5 × 60', need: screws['5 × 60'], product: 'Standers Pozidriv, boîte de 70', shop: leroy, url: `${LINKS.screw}standers-5-x-l-60-mm-82231862.html`, pack: 70, price: 8.99 },
    { group: metal, name: 'Vis à bois 5 × 100', need: screws['5 × 100'], product: 'Strüber Torx, boîte de 200', shop: 'Amazon', url: amazon('B0BV72NN1V'), pack: 200, price: 17.19 },
    { group: metal, name: 'Pieds réglables M10', need: h.feet, product: 'DAJAVE, lot de 16', shop: 'Amazon', url: amazon('B0FBFJY87G'), pack: 16, price: 22.16 },
    { group: metal, name: 'Rondelles larges M10, 30 mm', need: h.feet, product: 'Inox, lot de 30', shop: 'Amazon', url: amazon('B0HP8MRYNF'), pack: 30, price: 6.9 },
    { group: metal, name: 'Fixations au mur : range-bois, râtelier, scies à main, niveau, rallonge', need: woodRack(l).anchors.length + CLAMPS.anchors + PRESSES.anchors + 6, product: 'À relever : à choisir une fois le mur connu', shop: '—', pack: 1 },
    { group: rest, name: 'Coulisses de 550 mm', need: l.chests.length, unit: 'paires', product: 'ToBeGreat, la paire', shop: 'Amazon', url: amazon('B0FSKRB7BX'), pack: 1, price: 23.71 },
    { group: rest, name: 'Lampes à pince', need: l.lamps.length, product: 'iZELL, pince à ressort, col de 70 cm', shop: 'Amazon', url: amazon('B0BHWDFFZS'), pack: 1, price: 21.99 },
    { group: rest, name: 'Rallonge USB, 1 m', need: 1, product: 'Amazon Basics, USB-A mâle et femelle', shop: 'Amazon', url: amazon('B00NH11R3I'), pack: 1, price: 5.39 },
    { group: rest, name: 'Aspirateur', need: 1, product: 'Kärcher WD 6 P S', shop: leroy, url: 'https://www.leroymerlin.fr/produits/aspirateur-de-chantier-eau-et-poussieres-karcher-wd6-p-s-28-kpa-30-l-classe-n-83744040.html', pack: 1, price: 182.77 },
    { group: rest, name: 'Tuyau souple de 35 mm', need: tubes, unit: 'm', product: 'Wessper, 20 m, 42 mm dehors', shop: 'Amazon', url: amazon('B08H2CL45Q'), pack: HOSE_ROLL / 1000, price: 65.99 },
    { group: rest, name: 'Réduction de 64 mm vers le tuyau', need: 1, product: 'Kit de 4 manchons, 100 à 35 mm', shop: 'Amazon', url: amazon('B0B1CBSRZ8'), pack: 1, price: 12.99 },
    { group: rest, name: 'Embouts de tuyau à étages', need: 6, product: 'De 25 à 42 mm, lot de 6', shop: 'Amazon', url: amazon('B0CKSJLMLG'), pack: 6, price: 9.99 },
    { group: rest, name: 'Colliers de tuyau, 32 à 50 mm', need: 14, product: 'Inox, lot de 10', shop: 'Amazon', url: amazon('B0D4LY9KXJ'), pack: 10, price: 8.99 },
    { group: rest, name: 'Coudes PVC de 50, 87°', need: 3, product: 'Évacuation, à coller, mâle et femelle', shop: leroy, url: `${LINKS.site}coude-87-3-en-pvc-a-coller-femelle-male-d-50-56178955.html`, pack: 1, price: 1.99 },
    { group: rest, name: 'Tube PVC d’évacuation de 50, pour les manchons', need: 1, unit: 'm', product: 'Longueur de 1 m', shop: leroy, url: `${LINKS.site}tube-pvc-evacuation-diam-50-mm-1m-56178773.html`, pack: 1, price: 4.59 },
    { group: rest, name: 'Bac Euronorm 60 L, pour les copeaux', need: 1, product: '60 × 40 × 32 cm, parois pleines', shop: 'Tecnomat', url: 'https://www.tecnomat.fr/produits/bac-de-manutention-euronorm-60-l-60-x-40-x-h-32-cm-parois-pleines-289716.html', pack: 1, price: 15.9 },
    { group: rest, name: 'Extincteur à poudre, 2 kg', need: 1, product: 'Lifebox, ABC, NF', shop: leroy, url: `${LINKS.site}extincteur-2kg-nf-poudre-abc-lifebox-80100034.html`, pack: 1, price: 32.99 },
    { group: power230, name: 'Multiprises de 4 à interrupteur', need: 2, product: 'Electraline 35480, 23 cm', shop: 'Amazon', url: amazon('B0FPR4ZCQX'), pack: 1, price: 15.99 },
    { group: power230, name: 'Rallonge de 3 m, une seule prise, pour la prise auto', need: 1, product: 'À choisir : 16 A, avec terre, 3G1,5 au moins', shop: '—', pack: 1 },
    { group: power230, name: 'Prises simples en saillie, avec terre', need: h.sockets, product: 'Lexman Surface blanche, bornes automatiques', shop: leroy, url: `${LINKS.site}prise-avec-terre-saillie-complet-surface-lexman-blanc-82603340.html`, pack: 1, price: 3.09 },
    { group: power230, name: 'Interrupteur général bipolaire 16 A, en saillie', need: 1, product: 'Schneider Mureva Styl MUR35033, gris', shop: 'Amazon', url: amazon('B073V8ZN8Z'), pack: 1, price: 15.02 },
    { group: power230, name: 'Groupe de 4 prises en saillie', need: 1, product: 'Miratic noir, 16 A', shop: 'Amazon', url: amazon('B0CYHW1HDF'), pack: 1, price: 12.29 },
    { group: power230, name: 'Boîte de dérivation étanche', need: 1, product: 'Legrand Plexo, 80 × 80', shop: 'Amazon', url: amazon('B00BBI02XU'), pack: 1, price: 5.6 },
    { group: power230, name: 'Câble 3G2,5 rigide U1000R2V noir', need: mainLength(l), unit: 'm', product: 'Couronne de 50 m', shop: leroy, url: `${LINKS.site}cable-electrique-3g-2-5-mm2-u1000r2v-l-50-m-noir-70808703.html`, pack: 50, price: 69.99 },
    { group: power230, name: 'Attaches-câbles à clouer, blanches', need: power(l).ties.length, product: 'Lot de 400, en 4, 6, 8 et 10 mm', shop: 'Amazon', url: amazon('B0GH5QNBMQ'), pack: 400, price: 9.49 },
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
    return `<div class="buy" data-buy="${b.name}"><b>${b.name} (${count(b.need)}${b.unit ? ` ${b.unit}` : ''})</b><span>${b.url ? `<a href="${b.url}" target="_blank" rel="noopener">${text}</a>` : text}</span><span>${b.price ? euros(b.price * n) : '—'}</span><span>${b.shop}</span></div>`
  }
  const missing = list.filter((b) => !b.price).length
  const groups = [...new Set(list.map((b) => b.group))].map((g) => {
    const own = list.filter((b) => b.group === g)
    return `<h2>${g} : ${totalOf(own) ? euros(totalOf(own)) : 'pas de prix'}</h2>\n<div class="buy head"><span>Pièce</span><span>Produit</span><span>Prix</span><span>Où</span></div>\n${own.map(row).join('\n')}`
  })
  return `<p><b>Total des prix relevés : ${euros(totalOf(list))}</b>, lots complets, sans le port.${missing ? ` Il manque ${missing} prix : « — ».` : ''}</p>\n${groups.join('\n')}`
}
