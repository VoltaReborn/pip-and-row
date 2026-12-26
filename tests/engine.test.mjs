import test from 'node:test'
import assert from 'node:assert/strict'
import {BOARD, createGame, moves, play, reason, validateGame, protectedCell, windowsAt} from '../docs/engine.js'
import {chooseMove} from '../docs/ai.js'

const players = (seats = 2, sides = 2) => Array.from({length: seats}, (_, i) =>
  ({name: 'Seat ' + (i + 1), team: i % sides, level: null}))
const deal = (options = {}) => createGame({players: players(), seed: 42, ...options})
const place = (cell, index = 0) => ({type: 'play', cell, index})
const swap = index => ({type: 'exchange', index})
const pass = {type: 'pass'}
const copy = x => JSON.parse(JSON.stringify(x))

// Small tactical fixtures don't model a particular deal. Persistence tests
// below always use complete, real games instead.
function position(hand, mine = [], theirs = [], goal = 2) {
  const game = deal({goal})
  game.hands[0] = hand
  mine.forEach(i => { game.board[i] = 0 })
  theirs.forEach(i => { game.board[i] = 1 })
  return game
}

test('balanced board, two 52-card decks, hand sizes and repeatable shuffling', () => {
  const cards = [...'SHDC'].flatMap(s => 'A 2 3 4 5 6 7 8 9 10 J Q K'.split(' ').map(r => r + s))
  assert.equal(BOARD.length, 100)
  assert.deepEqual(BOARD.flatMap((v, i) => v === '*' ? [i] : []), [0, 9, 90, 99])
  for (const card of cards) {
    const spots = BOARD.flatMap((v, i) => v === card ? [i] : [])
    assert.equal(spots.length, card.startsWith('J') ? 0 : 2)
    if (!spots.length) continue
    const [a, b] = spots
    assert.ok(a < 50 && b >= 50)
    assert.ok(Math.max(Math.abs(a % 10 - b % 10), Math.floor(b / 10) - Math.floor(a / 10)) >= 5)
  }
  for (let row = 0; row < 10; row++) {
    for (const list of [BOARD.slice(row * 10, row * 10 + 10), BOARD.filter((_, i) => i % 10 === row)]) {
      for (const s of 'SHDC') assert.ok([2, 3].includes(list.filter(c => c.endsWith(s)).length))
    }
  }
  for (const [seats, sides, size] of [[2, 2, 7], [3, 3, 6], [4, 4, 6], [4, 2, 6], [6, 3, 5], [6, 2, 5]]) {
    const game = deal({players: players(seats, sides)})
    assert.equal(game.hands.length, seats)
    game.hands.forEach(h => assert.equal(h.length, size))
    assert.deepEqual(game.deck.concat(game.hands.flat()).sort(), cards.concat(cards).sort())
    assert.ok(validateGame(game))
  }
  assert.deepEqual(deal(), deal())
  assert.notDeepEqual(deal(), deal({seed: 43}))
  for (const goal of [0, 4, 1.5, '1']) assert.throws(() => deal({goal}))
  assert.throws(() => deal({players: players(1)}))
})

test('legal moves match validation, draw into the same slot and leave prior state intact', () => {
  const s = position(['4H', 'KD'])
  const before = copy(s)
  assert.deepEqual(moves(s), [place(1), place(69), place(47, 1), place(96, 1)])
  for (const bad of [null, {}, place(-1), place(100), place(1.5), place('1'), place(1, '0'),
    place(1, -1), place(1, 3), place(23), place(0), swap(0), pass]) {
    assert.ok(reason(s, bad))
    assert.throws(() => play(s, bad), {message: reason(s, bad)})
  }
  const next = play(s, place(1))
  assert.equal(next.hands[0][0], s.deck.at(-1))
  assert.equal(next.hands[0][1], 'KD')
  assert.deepEqual(next.discard, ['4H'])
  assert.equal(next.board[1], 0)
  assert.equal(next.turn, 1)
  assert.equal(next.ply, 1)
  assert.deepEqual(s, before)
  next.hands[1] = ['4H']
  assert.match(reason(next, place(1)), /already/)
  assert.deepEqual(moves(next), [place(69)])
})

test('new draws track the slot per seat even for identical cards and an exhausted deck', () => {
  const s = deal({seed: 12})
  assert.deepEqual(s.drawn, [null, null])
  assert.equal(s.hands[0][2], s.deck.at(-1))
  const same = play(s, place(17, 2))
  assert.deepEqual(same.hands[0], s.hands[0])
  assert.deepEqual(same.drawn, [2, null])
  const reply = moves(same).find(m => m.type === 'play')
  const next = play(same, reply)
  assert.deepEqual(next.drawn, [2, reply.index])
  assert.deepEqual(same.drawn, [2, null])
  next.deck = ['3H']
  const duplicate = play(next, place(8, 5))
  assert.equal(duplicate.hands[0][2], duplicate.hands[0][5])
  assert.deepEqual(duplicate.drawn, [5, reply.index])
  const noDraw = play(duplicate, moves(duplicate).find(m => m.type === 'play'))
  assert.deepEqual(noDraw.drawn, [5, null])
  assert.deepEqual(play(noDraw, moves(noDraw)[0]).drawn, [null, null])
})

test('last board action survives an exchange and follows the next placement or removal', () => {
  const s = position(['4H','JS'], [1], [69,47])
  assert.equal(s.lastPlay, null)
  s.turn=1
  s.hands[1]=['JC']
  const placed=play(s,place(35))
  assert.equal(placed.lastPlay.cell,35)
  const traded=play(placed,swap(0))
  assert.equal(traded.last.type,'exchange')
  assert.deepEqual(traded.lastPlay,placed.last)
  const cleared=play(traded,place(47,1))
  assert.equal(cleared.lastPlay.kind,'remove')
  assert.equal(cleared.lastPlay.cell,47)
})

test('both two-eyed Jacks target only open non-corners', () => {
  for (const c of ['JD', 'JC']) {
    const s = position([c], [11], [35])
    assert.equal(moves(s).length, 94)
    for (const cell of [0, 9, 90, 99, 11, 35]) assert.ok(reason(s, place(cell)))
    assert.equal(play(s, place(63)).board[63], 0)
    assert.ok(reason(s, swap(0)))
  }
})

test('both one-eyed Jacks reject allied, empty, free and protected spaces', () => {
  for (const c of ['JH', 'JS']) {
    const s = position([c], [4], [5, 10, 11, 12, 13, 14])
    s.players = players(4)
    s.lines.push({team: 1, cells: [10, 11, 12, 13, 14]})
    assert.deepEqual(moves(s), [place(5)])
    assert.match(reason(s, place(4)), /own/)
    assert.match(reason(s, place(11)), /completed/)
    assert.equal(play(s, place(5)).board[5], null)
    assert.deepEqual(moves(position([c])), [pass])
    assert.ok(reason(s, swap(0)))
  }
})

test('a dead non-Jack can be exchanged once per turn without spending that turn', () => {
  const s = position(['4H', 'KD', 'JC'], [69, 47], [1, 96])
  const t = play(s, swap(0))
  assert.deepEqual(t.drawn, [0, null])
  assert.equal(t.turn, 0)
  assert.equal(t.ply, 0)
  assert.equal(t.hands[0][0], s.deck.at(-1))
  assert.deepEqual(t.discard, ['4H'])
  assert.match(reason(t, swap(1)), /one exchange/)
  const u = play(t, place(13, 2))
  assert.deepEqual(u.drawn, [2, null])
  assert.equal(u.exchanged, false)
  assert.equal(u.turn, 1)
  s.deck = []
  assert.match(reason(s, swap(0)), /empty/)
  const last = play(s, place(13, 2))
  assert.deepEqual(last.hands[0], ['4H', 'KD'])
  const stuck = position(['KD'], [47, 96])
  assert.deepEqual(moves(stuck), [swap(0)])
  assert.ok(reason(stuck, pass))
})

test('a rotation of passes draws, unless exchanges are still changing hands', () => {
  const s = position(['4H'], [1, 69])
  s.deck = ['JD', '4H']
  s.hands[1] = ['JH']
  s.board[1] = s.board[69] = 1
  const exchanged = play(s, swap(0))
  const passed = play(play(exchanged, pass), pass)
  assert.equal(passed.winner, null)
  assert.deepEqual(moves(passed), [swap(0)])
  const exhausted = copy(s)
  exhausted.deck = []
  assert.equal(play(play(exhausted, pass), pass).winner, -1)
})

test('all 192 five-cell windows score in all directions without edge wrapping', () => {
  let n = 0
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      if (x + dx * 4 < 0 || x + dx * 4 > 9 || y + dy * 4 > 9) continue
      const cells = Array.from({length: 5}, (_, i) => (y + dy * i) * 10 + x + dx * i)
      const s = position(['JD'], cells.filter(i => i !== cells[2] && BOARD[i] !== '*'), [], 1)
      const next = play(s, place(cells[2]))
      assert.equal(next.winner, 0)
      // Near a free corner the leftmost five may include that corner.
      assert.equal(next.lines.length, 1)
      assert.ok(next.lines[0].cells.every(i => cells.includes(i) || BOARD[i] === '*'))
      assert.ok(windowsAt[cells[2]].some(w => w.join() === cells.join()))
      n++
    }
  }
  assert.equal(n, 192)
  assert.equal(windowsAt.flat().length, n * 5)
  assert.deepEqual(play(position(['JD'], [17, 18, 19, 20]), place(21)).lines, [])
})

test('two teams share the same corner and teammates share protected lines', () => {
  const s = position(['4H'], [2, 3, 4], [10, 20, 30])
  s.players = players(4)
  s.hands.push(['JS'], ['JC'])
  s.hands[1] = [BOARD[40]]
  const t = play(play(s, place(1)), place(40))
  assert.deepEqual(t.lines.map(l => l.team), [0, 1])
  assert.equal(t.board[0], null)
  assert.ok(protectedCell(t, 4))
  assert.match(reason(t, place(10)), /completed/)
  assert.match(reason(t, place(4)), /own/)
  assert.equal(t.turn, 2)
})

test('bridging a nine, crossing lines and limiting overlap on later turns', () => {
  const s = position(['JC'], [20, 21, 22, 23, 25, 26, 27, 28, 4, 14, 34, 44], [], 3)
  const t = play(s, place(24))
  assert.equal(t.lines.length, 3)
  assert.equal(t.winner, 0)
  assert.deepEqual(moves(t), [])
  assert.throws(() => play(t, place(3)), /over/)
  const run = position(['JC'], [40, 41, 42, 43, 44])
  run.lines.push({team: 0, cells: [40, 41, 42, 43, 44]})
  assert.equal(play(run, place(45)).lines.length, 1)
  run.board[45] = run.board[46] = run.board[47] = 0
  assert.equal(play(run, place(48)).winner, 0)
})

test('Expert finishes two intersecting lines and spends a normal card before its wild', () => {
  const s = position(['JD', BOARD[44]], [42, 43, 45, 46, 24, 34, 54, 64], [1, 2, 3])
  const {move} = chooseMove(s, 'Expert')
  assert.deepEqual(move, place(44, 1))
  assert.equal(play(s, move).winner, 0)
})

test('Expert averts a loss before taking a nonwinning line and wins immediately when possible', () => {
  const s = position(['JD'], [60, 61, 62, 63], [32, 33, 34, 35, 36, 1, 2, 3])
  s.lines = [{team: 1, cells: [32, 33, 34, 35, 36]}]
  assert.deepEqual(chooseMove(s, 'Expert').move, place(4))
  s.lines = []
  s.goal = 1
  assert.equal(play(s, chooseMove(s, 'Expert').move).winner, 0)
})

test('Expert uses a removal at a crossing to stop both threats', () => {
  const s = position(['JH', '4H'], [], [41, 42, 43, 44, 14, 24, 34], 1)
  assert.deepEqual(chooseMove(s, 'Expert').move, place(44))
})

test('Expert preserves the last wild in the opening and follows a held continuation', () => {
  const s = position(['JC', BOARD[55], BOARD[25], BOARD[19]])
  assert.notEqual(chooseMove(s, 'Expert').move.index, 0)
  const t = position([BOARD[44], BOARD[45], BOARD[67]], [41, 42, 43], [40])
  assert.ok([44, 45].includes(chooseMove(t, 'Expert').move.cell))
})

test('Expert counts public discards and stops spending moves on impossible threats', () => {
  const s = position([BOARD[4], BOARD[44], BOARD[45]], [41, 42, 43], [1, 2, 3], 1)
  assert.equal(chooseMove(s, 'Expert').move.cell, 4)
  // All wilds are gone. The last copy of the threatened square is ours.
  s.discard = ['JC', 'JD', 'JC', 'JD', BOARD[4]]
  assert.ok([44, 45].includes(chooseMove(s, 'Expert').move.cell))
})

test('Expert saves its more flexible Jack when a removal will stop a win', () => {
  const s = position(['JD', 'JS'], [], [1, 2, 3], 1)
  const {move} = chooseMove(s, 'Expert')
  assert.equal(move.index, 1)
  assert.ok([1, 2, 3].includes(move.cell))
})

test('AI never accesses the draw order or other hands, and handles exchanges and passes', () => {
  for (const level of ['Easy', 'Medium', 'Hard', 'Expert']) {
    const s = position(['JD', '4H', 'JS'], [11, 12], [34, 35, 36])
    const expected = chooseMove(s, level)
    const hidden = () => { throw Error('Hidden card accessed') }
    s.deck = new Proxy(s.deck, {get(a, key) { return key === 'length' ? a.length : hidden() }})
    Object.defineProperty(s.hands, 1, {get: hidden})
    assert.deepEqual(chooseMove(s, level), expected)
    assert.deepEqual(chooseMove(position(['4H'], [69], [1]), level).move, swap(0))
    assert.deepEqual(chooseMove(position(['JS']), level).move, pass)
  }
})

test('save restoration preserves the next move, winner and card inventory across full games', () => {
  for (const [seats, sides, goal] of [[2, 2, 1], [3, 3, 2], [4, 2, 3], [6, 3, 1]]) {
    let game = deal({players: players(seats, sides), goal})
    let actions = 0
    while (game.winner === null) {
      assert.ok(++actions < 105 * seats + 104)
      const restored = copy(game)
      assert.ok(validateGame(restored))
      assert.deepEqual(restored, game)
      const {move} = chooseMove(restored, 'Expert')
      assert.deepEqual(chooseMove(game, 'Expert').move, move)
      assert.equal(reason(restored, move), null)
      game = play(restored, move)
    }
    assert.ok(validateGame(copy(game)))
    assert.deepEqual(moves(copy(game)), [])
  }
})

test('save checks reject malformed boards, lines, turns, cards, winners and last actions', () => {
  const game = deal()
  for (const patch of [
    {turn: 5}, {goal: -1}, {board: []}, {hands: []}, {deck: [null]}, {winner: 0},
    {last: {}}, {passes: 20}, {exchanged: true}, {lines: [null]},
    {board: [0, ...game.board.slice(1)]}, {lines: [{team: 0, cells: [50, 52, 54, 56, 58]}]},
    {players: [{}, {}]}, {players: null}
  ]) assert.equal(validateGame({...game, ...patch}), false)
  assert.equal(validateGame(null), false)
  const next = play(game, moves(game)[0])
  assert.equal(validateGame({...next, last: {...next.last, cell: 101}}), false)
})
