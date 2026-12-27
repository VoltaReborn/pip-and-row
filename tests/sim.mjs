// Run with node tests/sim.mjs [paired deals] [first seed].
// Results are deterministic, including the lower levels' move variation.
import assert from 'node:assert/strict'
import {createGame, play, reason, validateGame} from '../docs/engine.js'
import {chooseMove} from '../docs/ai.js'

const pairs = Number(process.argv[2] ?? 50)
const first = Number(process.argv[3] ?? 0)
assert.ok(Number.isInteger(pairs) && pairs >= 1 && pairs <= 5000)
assert.ok(Number.isInteger(first) && first >= 0 && first + pairs < 2 ** 32)
const games = []
let actions = 0, exchanges = 0, removals = 0, wilds = 0, passes = 0, multiple = 0

function match(seed, sides, goal, levels) {
  const players = levels.map((level, i) => ({name: 'Bot ' + (i + 1), team: i % sides, level}))
  let s = createGame({players, seed, goal, starter:seed % players.length})
  const note = [seed, levels.join('/'), sides, goal].join(' ')
  while (s.winner === null) {
    assert.ok(s.ply < 105 * levels.length, 'Stalled game ' + note)
    const {move, explanation} = chooseMove(s)
    assert.ok(explanation.length, note)
    assert.equal(reason(s, move), null, note)
    const n = play(s, move)
    assert.ok(validateGame(n), note)
    if (move.type === 'exchange') exchanges++
    if (move.type === 'pass') passes++
    if (n.last.kind === 'remove') removals++
    if (n.last.kind === 'wild') wilds++
    if (n.lines.length > s.lines.length + 1) multiple++
    actions++
    s = n
  }
  games.push(s.ply)
  return s.winner
}

// Swap seats on the same shuffled deck to balance first move and hand quality.
const results = []
for (const opponent of ['Easy', 'Medium', 'Hard']) {
  let wins = 0, losses = 0, draws = 0
  for (let i = first; i < first + pairs; i++) {
    for (const side of [0, 1]) {
      const levels = side ? [opponent, 'Expert'] : ['Expert', opponent]
      const winner = match(i, 2, 2, levels)
      if (winner === -1) draws++
      else if (winner === side) wins++
      else losses++
    }
  }
  results.push({opponent, wins, losses, draws})
}

// Also stress crowded boards, mixed difficulty, shared scores and deck exhaustion.
const mixed = []
for (const [seats, sides, goal] of [[2, 2, 3], [3, 3, 1], [4, 4, 1], [4, 2, 2], [6, 2, 2], [6, 3, 1]]) {
  const outcome = {seats, sides, goal, games: pairs, draws: 0}
  for (let i = first; i < first + pairs; i++) {
    const levels = Array.from({length: seats}, (_, seat) =>
      i % 2 ? 'Expert' : ['Expert', 'Hard', 'Medium', 'Easy'][(seat + i) % 4])
    if (match(i, sides, goal, levels) === -1) outcome.draws++
  }
  mixed.push(outcome)
}
console.log(JSON.stringify({
  first, pairs, expert: results, mixed,
  totals: {games: games.length, actions, exchanges, removals, wilds, passes, multiple,
    minTurns: Math.min(...games), maxTurns: Math.max(...games),
    meanTurns: Number((games.reduce((a, b) => a + b, 0) / games.length).toFixed(2))}
}, null, 2))
