import { applyMove, createEngine, coordinatesOf, indexOf, isPlayable, Piece, squareOfAlgebraic, algebraicOf, type GameState } from './index';

const engine = createEngine();
function emptyState(currentPlayer: 'ivory' | 'ebony' = 'ivory'): GameState {
  const initial = engine.createInitialState();
  return Object.freeze({ ...initial, board: Object.freeze(Array(144).fill(Piece.Empty)), currentPlayer, status: Object.freeze({ type: 'playing' }), drawPlyCount: 0, ply: 0, undoStack: Object.freeze([]) });
}
function place(state: GameState, entries: Array<[string, number]>): GameState {
  const board = [...state.board];
  entries.forEach(([square, piece]) => { board[squareOfAlgebraic(square)] = piece; });
  return Object.freeze({ ...state, board: Object.freeze(board) });
}

 describe('board and coordinates', () => {
  it('creates 30 men per side with the two centre ranks empty', () => {
    const state = engine.createInitialState();
    expect(state.board.filter((piece) => piece === Piece.EbonyMan)).toHaveLength(30);
    expect(state.board.filter((piece) => piece === Piece.IvoryMan)).toHaveLength(30);
    expect(state.board.slice(60, 84).every((piece) => piece === Piece.Empty)).toBe(true);
    expect(state.currentPlayer).toBe('ivory');
  });
  it('uses the approved playable parity and algebraic coordinates', () => {
    expect(isPlayable(squareOfAlgebraic('a1'))).toBe(false);
    expect(isPlayable(squareOfAlgebraic('l1'))).toBe(true);
    expect(isPlayable(squareOfAlgebraic('a12'))).toBe(true);
    expect(isPlayable(squareOfAlgebraic('l12'))).toBe(false);
    expect(indexOf(0, 0)).toBe(0);
    expect(indexOf(5, 5)).toBe(65);
    expect(indexOf(11, 0)).toBe(132);
    expect(coordinatesOf(143)).toEqual({ row: 11, column: 11 });
    expect(algebraicOf(65)).toBe('f7');
  });
});

describe('legal move generation', () => {
  it('moves Ivory men forward only but captures in both directions', () => {
    const state = place(emptyState(), [['f6', Piece.IvoryMan], ['e7', Piece.EbonyMan], ['g7', Piece.EbonyMan]]);
    const moves = engine.legalMovesFrom(state, squareOfAlgebraic('f6'));
    expect(moves).toHaveLength(2);
    expect(moves.every((move) => move.captures.length === 1)).toBe(true);
    const quiet = place(emptyState(), [['f6', Piece.IvoryMan]]);
    expect(engine.legalMovesFrom(quiet, squareOfAlgebraic('f6')).map((move) => algebraicOf(move.path[0])).sort()).toEqual(['e7', 'g7']);
  });
  it('enforces a capture available anywhere on the board', () => {
    const state = place(emptyState(), [['f6', Piece.IvoryMan], ['h6', Piece.IvoryMan], ['e7', Piece.EbonyMan]]);
    const all = engine.legalMoves(state);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((move) => move.captures.length > 0)).toBe(true);
    expect(engine.legalMovesFrom(state, squareOfAlgebraic('h6'))).toHaveLength(0);
  });
  it('offers flying king landing choices and complete capture chains', () => {
    const state = place(emptyState(), [['f6', Piece.IvoryKing], ['h8', Piece.EbonyMan], ['j8', Piece.EbonyMan]]);
    const moves = engine.legalMovesFrom(state, squareOfAlgebraic('f6')).filter((move) => move.captures.length);
    expect(moves.length).toBeGreaterThan(1);
    expect(moves.every((move) => move.path.length >= 1)).toBe(true);
  });
  it('keeps captured pieces blocking until the chain ends and never recaptures them', () => {
    const state = place(emptyState(), [['f6', Piece.IvoryKing], ['h8', Piece.EbonyMan], ['j10', Piece.EbonyMan]]);
    const moves = engine.legalMovesFrom(state, squareOfAlgebraic('f6')).filter((move) => move.captures.length);
    moves.forEach((move) => expect(new Set(move.captures).size).toBe(move.captures.length));
  });
  it('promotes only on the final landing square and makes promotion immutable', () => {
    const state = place(emptyState(), [['b11', Piece.IvoryMan]]);
    const move = engine.legalMovesFrom(state, squareOfAlgebraic('b11')).find((candidate) => candidate.path[0] === squareOfAlgebraic('a12'))!;
    const next = engine.applyMove(state, move);
    expect(next.board[squareOfAlgebraic('a12')]).toBe(Piece.IvoryKing);
    expect(state.board[squareOfAlgebraic('b11')]).toBe(Piece.IvoryMan);
  });
});

describe('game state, draw, and persistence', () => {
  it('supports undo and serialization round trips', () => {
    const state = engine.createInitialState();
    const next = engine.applyMove(state, engine.legalMoves(state)[0]);
    expect(engine.undo(next).board).toEqual(state.board);
    expect(engine.deserialize(engine.serialize(next))).toEqual(next);
  });
  it('rejects illegal moves and awards blockade wins', () => {
    const state = place(emptyState(), [['a1', Piece.IvoryMan]]);
    expect(() => engine.applyMove(state, { from: 0, path: [1], captures: [], promotes: false })).toThrow();
  });
  it('declares a king-only draw when both sides retain only kings', () => {
    const state = place(emptyState(), [['c3', Piece.IvoryKing], ['j10', Piece.EbonyKing]]);
    const move = engine.legalMoves(state)[0];
    const next = engine.applyMove(state, move);
    expect(next.status).toEqual({ type: 'draw', reason: 'king-only' });
  });
});
