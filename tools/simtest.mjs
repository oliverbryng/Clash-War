// Headless simulation test: AI vs AI matches to validate rules, pathing and balance.
import { Battle } from '../src/game/battle.js';
import { AIPlayer, AI_DECKS } from '../src/game/ai.js';
import { DIFFICULTIES } from '../src/data/arenas.js';
import { isWalkable } from '../src/game/navigation.js';
import { CARDS } from '../src/data/cards.js';

const N = Number(process.argv[2] || 30);
const results = { 0: 0, 1: 0, '-1': 0 };
const reasons = {};
let illegal = 0, maxUnits = 0, totalTime = 0;
const cardWins = {}, cardGames = {};
const t0 = Date.now();
for (let m = 0; m < N; m++) {
  const d0 = AI_DECKS[m % AI_DECKS.length], d1 = AI_DECKS[(m * 3 + 1) % AI_DECKS.length];
  const b = new Battle({ playerDeck: d0, enemyDeck: d1, seed: 1000 + m });
  const a0 = new AIPlayer(b, 0, DIFFICULTIES[2]);
  const a1 = new AIPlayer(b, 1, DIFFICULTIES[2]);
  let steps = 0;
  while (b.phase !== 'ended' && steps < 60 * 400) {
    a0.update(1 / 60); a1.update(1 / 60);
    b.step(); b.drainEvents();
    steps++;
    if (steps % 30 === 0) {
      for (const u of b.units) if (!u.flying && u.dropT <= 0 && !isWalkable(u.x, u.y, u.radius * 0.5)) { illegal++; if (illegal < 6) console.log("illegal", u.def.id, u.x.toFixed(2), u.y.toFixed(2), u.deployT); }
      maxUnits = Math.max(maxUnits, b.units.length);
    }
  }
  results[b.result ? b.result.winner : -1]++;
  const r = b.result ? b.result.reason : 'timeout';
  reasons[r] = (reasons[r] || 0) + 1;
  totalTime += b.time;
  for (const [i, deck] of [[0, d0], [1, d1]]) for (const c of deck) {
    cardGames[c] = (cardGames[c] || 0) + 1;
    if (b.result && b.result.winner === i) cardWins[c] = (cardWins[c] || 0) + 1;
  }
  if (m < 5) console.log(`match ${m}: winner=${b.result?.winner} reason=${r} time=${b.time.toFixed(1)} crowns=${b.crowns} played=${b.players.map(p => p.stats.cardsPlayed)} dmg=${b.players.map(p => p.stats.damageDealt)}`);
}
console.log('results', results, 'reasons', reasons, 'avg time', (totalTime / N).toFixed(1), 'illegal samples', illegal, 'max units', maxUnits, 'ms', Date.now() - t0);
console.log(Object.keys(cardGames).map((c) => `${c}:${((cardWins[c] || 0) / cardGames[c] * 100).toFixed(0)}%`).join(' '));
