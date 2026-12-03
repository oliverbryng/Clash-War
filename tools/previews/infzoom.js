import { buildInfantrySheet, INFANTRY_TYPES } from '../../src/art/infantry.js';
export default async function (cv) {
  const g = cv.getContext('2d');
  let x = 10;
  g.imageSmoothingQuality = 'high';
  for (const t of ['rifleman', 'heavy_gunner', 'sniper', 'rocket_trooper']) {
    const s = buildInfantrySheet(t, 0), e = buildInfantrySheet(t, 1);
    g.drawImage(s.walk[2], x, 10, s.walk[2].width * 3, s.walk[2].height * 3);
    g.drawImage(e.walk[6], x, 260, e.walk[6].width * 3, e.walk[6].height * 3);
    g.drawImage(s.death[2], x, 500, s.death[2].width * 3, s.death[2].height * 3);
    x += 290;
  }
}
