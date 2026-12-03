// Card cycling and elixir economy for one player.
import { ELIXIR_MAX, ELIXIR_START } from '../core/config.js';

export class PlayerState {
  constructor(team, deckIds, rng) {
    this.team = team;
    this.deck = deckIds.slice();
    const order = rng.shuffle(deckIds.slice());
    this.hand = order.slice(0, 4);
    this.queue = order.slice(4);
    this.elixir = ELIXIR_START;
    this.leaked = 0;
    this.stats = { damageDealt: 0, unitsDeployed: 0, elixirSpent: 0, cardsPlayed: 0, towersDestroyed: 0, kills: 0 };
  }
  get next() { return this.queue[0]; }

  regen(amount) {
    const before = this.elixir;
    this.elixir = Math.min(ELIXIR_MAX, this.elixir + amount);
    if (before + amount > ELIXIR_MAX) this.leaked += before + amount - ELIXIR_MAX;
  }

  // Consume the hand slot that holds cardId. Returns slot index or -1.
  useCard(cardId) {
    const slot = this.hand.indexOf(cardId);
    if (slot < 0) return -1;
    this.queue.push(cardId);
    this.hand[slot] = this.queue.shift();
    return slot;
  }
}
