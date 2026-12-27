// Each half has one of every non-Jack, with the two copies at least five
// steps apart. Every row and column contains two or three of each suit.
export const BOARD = Object.freeze(`
 *  4H  7C  9D  3S  KH  AC 10D  AS   *
QC  5D  6S  AH  4C  2D  8S  3H  KC  7D
10H 9C  8D  5S  7H  6C  QD  4S  6H  2C
6D  KS  QH  8C  AD  9S  2H  5C  3D 10S
7S  8H 10C  4D  QS  5H  3C  KD  2S  9H
5H  3C  9D  2S  KH  7C  6D  AS  QH  8C
9S  6H  5C 10D  8S  AH  9C  2D  7S  4H
KC  7D  4S  3H  2C  QD  5S  8H 10C  AD
8D 10S  2H  QC  5D  3S  7H  6C  4D  KS
 *  AC  3D  6S 10H  4C  KD  QS  9H   *
`.trim().split(/\s+/))

const single = [...BOARD.slice(0, 50).filter(c => c !== '*'), 'JC', 'JD', 'JH', 'JS']
const pack = [...single, ...single]
const allCards = pack.slice().sort().join(',')
const squares = BOARD.flatMap((c, i) => c === '*' ? [] : [i])
const matches = new Map(single.map(c => [c, squares.filter(i => BOARD[i] === c)]))
const levels = [null, 'Easy', 'Medium', 'Hard', 'Expert']
const validCell = i => Number.isInteger(i) && i >= 0 && i < 100
const validGoal = n => Number.isInteger(n) && n >= 1 && n <= 3
const handSize = seats => seats === 2 ? 7 : seats <= 4 ? 6 : 5

// A common index for scoring and AI analysis, including windows at the edges.
export const windowsAt = Array.from({length: 100}, () => [])
for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
  for (let i = 0; i < 100; i++) {
    const endX = i % 10 + 4 * dx
    if (endX < 0 || endX > 9 || i + 40 * dy >= 100) continue
    const cells = Object.freeze(Array.from({length: 5}, (_, j) => i + (10 * dy + dx) * j))
    for (const cell of cells) windowsAt[cell].push(cells)
  }
}
windowsAt.forEach(Object.freeze)
Object.freeze(windowsAt)

export function kind(card) {
  if (card === 'JC' || card === 'JD') return 'wild'
  if (card === 'JS' || card === 'JH') return 'remove'
  return 'place'
}

function validPlayers(players) {
  if (!Array.isArray(players) || players.length < 2 || players.length > 6) return false
  const n = new Set(players.map(p => p?.team)).size
  return n >= 2 && n <= 4 && players.every(p =>
    p && Number.isInteger(p.team) && p.team >= 0 && p.team < n &&
    levels.includes(p.level) && typeof p.name === 'string' && p.name.length <= 64)
}

// Replays from before 1.0.3 always began at seat zero.
export function createGame({players, goal = 2, seed = Math.random() * 2 ** 32, starter = 0}) {
  if (!validPlayers(players)) throw Error('Choose 2–6 players on 2–4 sides.')
  if (!Number.isInteger(starter) || starter < 0 || starter >= players.length) throw Error('Invalid starting player.')
  if (!validGoal(goal)) throw Error('Choose a goal from one to three lines.')
  const deck = pack.slice()
  // Seeded Fisher–Yates so a deal can be reproduced without saving an RNG.
  let r = seed >>> 0
  for (let i = deck.length - 1; i > 0; i--) {
    r = (r + 0x6D2B79F5) >>> 0
    let t = Math.imul(r ^ r >>> 15, r | 1)
    t ^= t + Math.imul(t ^ t >>> 7, t | 61)
    const j = Math.floor(((t ^ t >>> 14) >>> 0) / 2 ** 32 * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  const hands = players.map(() => deck.splice(-handSize(players.length)))
  return {
    players: players.map(p => ({...p})), goal, turn: starter, hands, deck, discard: [],
    board: Array(100).fill(null), lines: [], winner: null, last: null, lastPlay: null,
    drawn: players.map(() => null),
    ply: 0, exchanged: false, passes: 0
  }
}

export function protectedCell(state, cell) {
  return state.lines.some(line => line.cells.includes(cell))
}

// Only collinear runs can have two or more common cells. In one direction
// there can be at most two new lines, and then only the two extreme windows.
// Considering them in order ensures a bridge across nine scores both.
export function overlaps(lines, team, cells) {
  return lines.some(line => {
    if (line.team !== team) return false
    let count = 0
    for (const i of cells) if (line.cells.includes(i) && ++count > 1) return true
    return false
  })
}

function award(board, lines, team, cell) {
  for (const cells of windowsAt[cell]) {
    if (cells.every(i => BOARD[i] === '*' || board[i] === team) && !overlaps(lines, team, cells)) {
      lines.push({team, cells})
    }
  }
}

function unavailable(state, card, cell) {
  if (!validCell(cell)) return 'Choose a space on the board.'
  if (BOARD[cell] === '*') return 'Corners are free for everyone.'
  const chip = state.board[cell]
  if (kind(card) === 'remove') {
    if (chip === null) return 'Choose an opponent’s chip to remove.'
    if (chip === state.players[state.turn].team) return 'You can’t remove your own side’s chips.'
    if (protectedCell(state, cell)) return 'That chip belongs to a completed line.'
  } else {
    if (chip !== null) return 'That space already has a chip.'
    if (kind(card) !== 'wild' && BOARD[cell] !== card) return 'The rank and suit must both match.'
  }
  return null
}

function cannotTrade(state, card) {
  if (kind(card) !== 'place') return 'Jacks can’t be exchanged.'
  if (state.exchanged) return 'Only one exchange per turn.'
  if (!state.deck.length) return 'The draw pile is empty.'
  if (matches.get(card).some(i => state.board[i] === null)) return 'You can still play that card.'
  return null
}

export function moves(state) {
  if (state.winner !== null) return []
  const legal = []
  state.hands[state.turn].forEach((card, index) => {
    if (!cannotTrade(state, card)) legal.push({type: 'exchange', index})
    for (const cell of kind(card) === 'place' ? matches.get(card) : squares) {
      if (!unavailable(state, card, cell)) legal.push({type: 'play', index, cell})
    }
  })
  return legal.length ? legal : [{type: 'pass'}]
}

export function reason(state, move) {
  if (state.winner !== null) return 'This game is over.'
  if (move?.type === 'pass') return moves(state)[0].type === 'pass' ? null : 'Play or exchange a card first.'
  if (!['play', 'exchange'].includes(move?.type)) return 'Choose a move.'
  const card = state.hands[state.turn][move.index]
  if (!Number.isInteger(move.index) || !card) return 'Select a card from your hand.'
  return move.type === 'exchange' ? cannotTrade(state, card) : unavailable(state, card, move.cell)
}

export function play(state, move) {
  const error = reason(state, move)
  if (error) throw Error(error)
  const {type, index} = move
  const {turn, players} = state
  const team = players[turn].team
  const card = type === 'pass' ? null : state.hands[turn][index]
  const cell = type === 'play' ? move.cell : null
  const last = {player: turn, type, card, cell, kind: cell === null ? null : kind(card)}
  // Replaying a saved move rebuilds the marked slot, even if two cards match.
  const next = {...state, last, drawn: state.drawn.slice()}
  next.drawn[turn] = null
  if (card) {
    next.discard = [...state.discard, card]
    next.deck = state.deck.slice()
    next.hands = state.hands.slice()
    const hand = next.hands[turn] = state.hands[turn].slice()
    if (next.deck.length) {
      hand[index] = next.deck.pop()
      next.drawn[turn] = index
    } else hand.splice(index, 1)
  }
  if (type === 'exchange') return {...next, exchanged: true, passes: 0}
  next.exchanged = false
  next.ply++
  next.passes = type === 'pass' && !state.exchanged ? state.passes + 1 : 0
  if (type === 'play') {
    // Exchanges and passes don't change the last space played on the board.
    next.lastPlay = last
    next.board = state.board.slice()
    if (last.kind === 'remove') next.board[cell] = null
    else {
      next.board[cell] = team
      next.lines = state.lines.slice()
      award(next.board, next.lines, team, cell)
      if (next.lines.filter(l => l.team === team).length >= next.goal) next.winner = team
    }
  }
  if (next.winner === null) {
    if (next.passes >= players.length || next.discard.length === pack.length) next.winner = -1
    else next.turn = (turn + 1) % players.length
  }
  return next
}

// Reject malformed saves before indexing a board or resuming an AI turn.
export function validateGame(s) {
  if (!s || !validPlayers(s.players) || !validGoal(s.goal)) return false
  const seats = s.players.length
  const teams = new Set(s.players.map(p => p.team))
  if (!Number.isInteger(s.turn) || !s.players[s.turn] ||
      !Number.isInteger(s.ply) || s.ply < 0 || s.ply > 105 * seats ||
      !Number.isInteger(s.passes) || s.passes < 0 || s.passes > seats ||
      typeof s.exchanged !== 'boolean' || !Array.isArray(s.hands) || s.hands.length !== seats ||
      !Array.isArray(s.deck) || !Array.isArray(s.discard) ||
      !s.hands.every(h => Array.isArray(h) && h.length <= handSize(seats) &&
        (s.deck.length === 0 || h.length === handSize(seats)))) return false
  const cards = [...s.deck, ...s.discard, ...s.hands.flat()]
  if (cards.length !== 104 || !cards.every(c => matches.has(c)) ||
      cards.sort().join(',') !== allCards) return false
  if (!Array.isArray(s.board) || s.board.length !== 100 ||
      !s.board.every((t, i) => t === null || (BOARD[i] !== '*' && teams.has(t)))) return false
  if (!Array.isArray(s.lines) || s.lines.length > teams.size * (s.goal - 1) + 8) return false
  const checked = []
  for (const line of s.lines) {
    if (!line || !teams.has(line.team) || !Array.isArray(line.cells) || line.cells.length !== 5 ||
        !validCell(line.cells[0]) || !windowsAt[line.cells[0]].some(c => c.every((v, i) => line.cells[i] === v)) ||
        !line.cells.every(i => BOARD[i] === '*' || s.board[i] === line.team) ||
        overlaps(checked, line.team, line.cells)) return false
    checked.push(line)
  }
  const won = [...teams].filter(team => checked.filter(l => l.team === team).length >= s.goal)
  const result = won[0] ?? (s.passes === seats || s.discard.length === 104 ? -1 : null)
  if (won.length > 1 || s.winner !== result) return false
  const m = s.last
  if (m === null) return !s.exchanged && !s.ply && !s.discard.length && s.board.every(t => t === null)
  if (!m || !Number.isInteger(m.player) || !s.players[m.player] ||
      s.exchanged !== (m.type === 'exchange')) return false
  const expectedTurn = (m.player + (s.exchanged || result !== null ? 0 : 1)) % seats
  if (expectedTurn !== s.turn) return false
  if (m.type === 'pass') return m.card === null && m.cell === null
  if (!matches.has(m.card) || m.card !== s.discard[s.discard.length - 1]) return false
  if (m.type === 'exchange') return kind(m.card) === 'place' && m.cell === null &&
    matches.get(m.card).every(i => s.board[i] !== null)
  return m.type === 'play' && validCell(m.cell) && BOARD[m.cell] !== '*' && m.kind === kind(m.card) &&
    (m.kind !== 'place' || BOARD[m.cell] === m.card) &&
    s.board[m.cell] === (m.kind === 'remove' ? null : s.players[m.player].team)
}
