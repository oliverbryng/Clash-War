import { buildVehicleSheet, buildHeliSheet, buildJetSheet, buildDroneSheet, buildBomber, buildMissile } from '../../src/art/vehicles.js';
export default async function (cv) {
  const g = cv.getContext('2d');
  let x = 10;
  for (const team of [0, 1]) {
    let y = 10 + team * 420;
    x = 10;
    for (const id of ['light_tank', 'battle_tank', 'artillery', 'apc', 'sentry_turret']) {
      const s = buildVehicleSheet(id, team);
      const cx = x + s.hull[0].width / 2, cy = y + s.hull[0].height / 2;
      g.drawImage(s.hull[0], x, y);
      g.drawImage(s.barrel, cx + s.turretOffset * 2, cy - s.barrel.height / 2);
      g.drawImage(s.turret, cx + s.turretOffset * 2 - s.turret.width / 2, cy - s.turret.height / 2);
      g.drawImage(s.wreck, x, y + 220);
      x += s.hull[0].width + 10;
    }
    const h = buildHeliSheet(team), j = buildJetSheet(team), d = buildDroneSheet(team);
    g.drawImage(h.body, 10 + team * 400, 860 - 400 + 300 * 0); 
  }
  const h0 = buildHeliSheet(0), h1 = buildHeliSheet(1), j0 = buildJetSheet(0), j1 = buildJetSheet(1), d0 = buildDroneSheet(0), b = buildBomber(), m = buildMissile();
  g.drawImage(h0.body, 900, 10); g.drawImage(h1.body, 900, 150); g.drawImage(j0.body, 900, 290); g.drawImage(j1.body, 900, 430); g.drawImage(d0.body, 900, 570); g.drawImage(b.body, 980, 570); g.drawImage(m, 900, 800);
}
