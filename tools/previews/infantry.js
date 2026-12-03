import { buildInfantrySheet, INFANTRY_TYPES } from '../../src/art/infantry.js';
export default async function (cv) {
  const g = cv.getContext('2d');
  let y = 10;
  for (const t of Object.keys(INFANTRY_TYPES)) {
    for (const team of [0, 1]) {
      const s = buildInfantrySheet(t, team);
      const frames = [...s.walk, s.idle, s.reload, ...s.death];
      frames.forEach((f, i) => g.drawImage(f, 10 + i * 82 + team * 0, y));
      y += 62;
    }
  }
}
