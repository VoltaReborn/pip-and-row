import {BOARD, kind, moves, overlaps, windowsAt} from './engine.js'

const windows = windowsAt.flatMap((lines, cell) => lines.filter(w => w[0] === cell))

// Noise for the lower levels depends only on public information and our hand.
// The same move is chosen after a reload, even when undoing an AI response.
function variation(state, hand) {
  let hash = 1
  for (const c of state.discard.concat(hand).join('')) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619)
  return () => ((hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0) / 2 ** 32)
}

function distinctLines(patterns) {
  const used = []
  for (const cells of patterns) {
    if (!overlaps(used, 0, cells)) used.push({team: 0, cells})
  }
  return used.length
}

// Find all paths open to a side. A one-hole path is also a threat that
// can be stopped by removing any eligible chip on it.
function analyze(state, teams, me) {
  const paths = []
  for (const team of teams) {
    const needed = state.goal - state.lines.filter(l => l.team === team).length
    const finishing = new Map()
    for (const cells of windows) {
      if (overlaps(state.lines, team, cells)) continue
      const gaps = [], blocks = []
      for (const i of cells) {
        if (BOARD[i] === '*' || state.board[i] === team) continue
        if (state.board[i] === null) gaps.push(i)
        else blocks.push(i)
      }
      if (blocks.length > (team === me ? 1 : 0)) continue
      const path = {team, cells, gaps, blocks, needed}
      paths.push(path)
      if (!blocks.length && gaps.length === 1 && team !== me) {
        if (!finishing.has(gaps[0])) finishing.set(gaps[0], [])
        finishing.get(gaps[0]).push(path)
      }
    }
    for (const group of finishing.values()) {
      const wins = distinctLines(group.map(p => p.cells)) >= needed
      for (const path of group) {
        path.wins = wins
        path.group = group
      }
    }
  }
  const byCell = Array.from({length: 100}, () => [])
  for (const path of paths) {
    for (const i of path.cells) byCell[i].push(path)
  }
  return byCell
}

function countCards(cards) {
  const counts = new Map()
  for (const card of cards) counts.set(card, (counts.get(card) || 0) + 1)
  return counts
}

function evaluate(state, move, ctx) {
  const {me, hand, paths, expert, medium, unknown, remainingWild} = ctx
  const {cell, index} = move
  const card = hand[index], action = kind(card)
  const removing = action === 'remove'
  const held = countCards(hand.filter((_, i) => i !== index))
  const wild = (held.get('JC') || 0) + (held.get('JD') || 0)
  let attack = 0, defense = 0, urgent = 0, threats = 0, best = 0, plans = 0
  const scoring = [], next = new Map(), stops = new Set()

  for (const p of paths[cell]) {
    const {gaps, blocks, team} = p
    const filled = 5 - gaps.length - blocks.length
    if (team !== me) {
      if (removing && state.board[cell] !== team) continue
      const impossible = expert && !remainingWild && gaps.some(i => unknown(BOARD[i]) === 0)
      if (impossible) continue
      if (filled === 4) {
        if (stops.has(p.group)) continue
        stops.add(p.group)
        const other = removing ? p.group.filter(q => !q.cells.includes(cell)) : []
        if (!other.length) threats++
        if (p.wins && (!other.length || distinctLines(other.map(q => q.cells)) < p.needed)) urgent++
      }
      const weight = [0.3, 1.4, 5.5, 25, 60][filled] ?? 0
      defense += weight * (expert && p.needed === 1 ? 1.16 : 1)
      continue
    }
    if (removing ? blocks[0] !== cell : blocks.length) continue
    if (!removing && filled === 4) {
      scoring.push(p.cells)
      continue
    }
    const after = removing ? [...gaps, cell] : gaps.filter(i => i !== cell)
    let value = removing ? [0, 0.3, 1.5, 6, 24][filled] : [0.6, 2.1, 8, 32][filled]
    best = Math.max(best, 5 - after.length)
    if (expert) {
      // A card in hand pays for exactly one space. Compare continuations
      // after spending this particular card, including the cost of a Jack.
      const supply = new Map(held)
      let covered = 0
      for (const i of after) {
        const c = BOARD[i]
        if (supply.get(c)) {
          supply.set(c, supply.get(c) - 1)
          covered++
        }
      }
      const missing = after.length - covered
      value += covered * (0.9 + filled)
      if (missing <= wild && after.length <= 4) {
        value += [0, 95, 44, 19, 10][after.length] * (missing ? 0.68 : 1)
        plans++
        if (after.length === 1) {
          if (!next.has(after[0])) next.set(after[0], [])
          next.get(after[0]).push(p.cells)
        }
      } else if (after.length === 1) value *= 0.48
      if (!wild && !remainingWild && after.some(i => !held.has(BOARD[i]) && !unknown(BOARD[i]))) value *= 0.12
    }
    attack += value
  }
  const made = distinctLines(scoring)
  const wins = made >= ctx.needed
  // A rival can cover only one open space per turn. In a crowded game
  // leave more of the long-range defense to the other sides.
  const defenseWeight = medium ? 0.48 : expert ? 1 / (ctx.sides - 1) : 1
  let score = attack + defense * defenseWeight * (removing ? 0.82 : 1)
  const bridge = [...next.values()].some(group => group.length > 1 && distinctLines(group) > 1)
  if (next.size > 1 || bridge) score += 155
  if (action !== 'place') {
    // Keep flexible cards early. A forced play, decisive block or strong
    // continuation can still justify spending one.
    score -= expert ? (removing ? 33 : 126) / (1 + wild * 0.65) : medium ? 6 : 25
  } else if (expert && held.get(card)) {
    // If the second copy becomes dead it can be cycled on a later turn.
    score += 1
  }
  score += threats * (medium ? 45 : 1000)
  score += made * 4000
  if (!medium) score += urgent * 20000
  if (wins) score += 1000000
  const explanation = wins ? 'That completes the winning line.' :
    urgent && !medium ? 'I blocked a possible winning move.' :
    made > 1 ? 'One chip completed multiple lines.' :
    made ? 'I finished a line to protect those chips.' :
    threats ? 'I blocked a line one chip from completion.' :
    next.size > 1 ? 'I set up two ways to finish a line.' :
    bridge ? 'I set up a spot that could complete two lines.' :
    removing && attack > defense ? 'I opened a path for my own chips.' :
    removing ? 'I removed a chip to disrupt a possible line.' :
    defense > attack ? 'I cut off a promising path.' :
    best === 4 ? 'My line is one chip away.' :
    plans ? 'This works with other cards in my hand.' :
    action === 'wild' ? 'A wild Jack opens up new paths.' :
    'This spot helps build a line.'
  return {move, score, explanation}
}

export function chooseMove(state, level = state.players[state.turn].level || 'Medium') {
  const legal = moves(state)
  if (!legal.length) throw Error('This game is over.')
  const exchange = legal.find(m => m.type === 'exchange')
  if (exchange) return {move: exchange, explanation: 'Both spots were taken, so I traded a dead card.'}
  if (legal[0].type === 'pass') return {move: legal[0], explanation: 'I have no legal move.'}
  const hand = state.hands[state.turn]
  const noise = variation(state, hand)
  if (level === 'Easy' && noise() < 0.58) {
    // Randomize by card first so 96 targets don't make wilds dominate play.
    const indices = [...new Set(legal.map(m => m.index))]
    const index = indices[Math.floor(noise() * indices.length)]
    const choices = legal.filter(m => m.index === index)
    const move = choices[Math.floor(noise() * choices.length)]
    const explanation = {place: 'I played on a matching card.', wild: 'My wild Jack can go on any open card.',
      remove: 'I used a one-eyed Jack to remove a chip.'}[kind(hand[index])]
    return {move, explanation}
  }
  const me = state.players[state.turn].team
  const teams = new Set(state.players.map(p => p.team))
  const seen = countCards(state.discard.concat(hand))
  const unknown = card => 2 - (seen.get(card) || 0)
  const ctx = {
    me, hand, paths: analyze(state, teams, me), unknown, sides: teams.size,
    needed: state.goal - state.lines.filter(l => l.team === me).length,
    remainingWild: unknown('JC') + unknown('JD'),
    expert: level === 'Expert', medium: level === 'Medium' || level === 'Easy'
  }
  const tested = new Set()
  let best
  // Ordinary cards precede wilds, so a Jack is never spent on a spot
  // reachable by playing its matching card.
  for (const move of legal.sort((a, b) => Number(kind(hand[a.index]) !== 'place') - Number(kind(hand[b.index]) !== 'place'))) {
    if (tested.has(move.cell)) continue
    tested.add(move.cell)
    const candidate = evaluate(state, move, ctx)
    candidate.score += noise() * (ctx.medium ? 52 : ctx.expert ? 0.15 : 5)
    if (!best || candidate.score > best.score) best = candidate
  }
  return {move: best.move, explanation: best.explanation}
}
