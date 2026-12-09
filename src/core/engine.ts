import { DEFAULT_RULES } from './rules';
import {
  BOARD_CELLS,
  BOARD_SIZE,
  GameError,
  Piece,
  algebraicOf,
  coordinatesOf,
  isKing,
  isPlayable,
  kingFor,
  manFor,
  moveKey,
  opponentOf,
  playerForPiece,
  type GameState,
  type GameStatus,
  type Move,
  type Player,
  type PieceCode,
  type PositionSnapshot,
  type RuleConfig,
  type Square,
} from './types';

const DIRECTIONS = [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const;
const inBounds = (row: number, column: number) => row >= 0 && row < BOARD_SIZE && column >= 0 && column < BOARD_SIZE;
const inPromotionRow = (player: Player, square: Square) => {
  const { row } = coordinatesOf(square);
  return player === 'ivory' ? row === 0 : row === BOARD_SIZE - 1;
};

function freezeSnapshot(snapshot: PositionSnapshot): PositionSnapshot {
  return Object.freeze({
    board: Object.freeze([...snapshot.board]),
    currentPlayer: snapshot.currentPlayer,
    drawPlyCount: snapshot.drawPlyCount,
    status: Object.freeze({ ...snapshot.status }) as GameStatus,
    ply: snapshot.ply,
  });
}

function freezeState(snapshot: PositionSnapshot, ruleVersion: string, undoStack: readonly PositionSnapshot[] = []): GameState {
  return Object.freeze({
    ...freezeSnapshot(snapshot),
    ruleVersion,
    undoStack: Object.freeze([...undoStack]),
  });
}

function snapshotOf(state: GameState): PositionSnapshot {
  return freezeSnapshot(state);
}

function assertRules(rules: RuleConfig): void {
  if (rules.boardSize !== BOARD_SIZE) throw new GameError('INVALID_STATE', 'This ruleset requires a 12×12 board.');
  if (rules.playableParity !== 0) throw new GameError('INVALID_STATE', 'This ruleset requires playable squares where (row + column) % 2 === 0.');
  if (rules.initialRowsPerPlayer !== 5 || rules.drawPlyLimit !== 50) throw new GameError('INVALID_STATE', 'Rule values conflict with the approved Sri Lanka Checkers rules.');
}

export function createInitialState(rules: RuleConfig = DEFAULT_RULES): GameState {
  assertRules(rules);
  const board: PieceCode[] = Array(BOARD_CELLS).fill(Piece.Empty);
  for (let row = 0; row < rules.initialRowsPerPlayer; row += 1) {
    for (let column = 0; column < BOARD_SIZE; column += 1) {
      const square = row * BOARD_SIZE + column;
      if (isPlayable(square, rules.playableParity)) board[square] = Piece.EbonyMan;
    }
  }
  for (let row = BOARD_SIZE - rules.initialRowsPerPlayer; row < BOARD_SIZE; row += 1) {
    for (let column = 0; column < BOARD_SIZE; column += 1) {
      const square = row * BOARD_SIZE + column;
      if (isPlayable(square, rules.playableParity)) board[square] = Piece.IvoryMan;
    }
  }
  return freezeState({ board, currentPlayer: 'ivory', drawPlyCount: 0, status: { type: 'playing' }, ply: 0 }, rules.version);
}

function capturesFrom(stateBoard: readonly PieceCode[], from: Square, captured: ReadonlySet<Square>): Move[] {
  const movingPiece = stateBoard[from];
  const player = playerForPiece(movingPiece);
  if (!player) return [];
  const king = isKing(movingPiece);
  const found: Move[] = [];
  const { row, column } = coordinatesOf(from);

  for (const [dr, dc] of DIRECTIONS) {
    let r = row + dr;
    let c = column + dc;
    if (!king) {
      if (!inBounds(r, c)) continue;
      const victim = r * BOARD_SIZE + c;
      const landingRow = r + dr;
      const landingColumn = c + dc;
      if (!inBounds(landingRow, landingColumn)) continue;
      const landing = landingRow * BOARD_SIZE + landingColumn;
      if (stateBoard[victim] !== Piece.Empty && playerForPiece(stateBoard[victim]) === opponentOf(player)
          && !captured.has(victim) && stateBoard[landing] === Piece.Empty) {
        found.push({ from, path: [landing], captures: [victim], promotes: false });
      }
      continue;
    }

    while (inBounds(r, c) && stateBoard[r * BOARD_SIZE + c] === Piece.Empty) {
      r += dr;
      c += dc;
    }
    if (!inBounds(r, c)) continue;
    const victim = r * BOARD_SIZE + c;
    if (playerForPiece(stateBoard[victim]) !== opponentOf(player) || captured.has(victim)) continue;
    r += dr;
    c += dc;
    while (inBounds(r, c) && stateBoard[r * BOARD_SIZE + c] === Piece.Empty) {
      found.push({ from, path: [r * BOARD_SIZE + c], captures: [victim], promotes: false });
      r += dr;
      c += dc;
    }
  }
  return found;
}

function completeCaptures(board: readonly PieceCode[], from: Square, player: Player): Move[] {
  const results: Move[] = [];
  const search = (position: PieceCode[], current: Square, path: Square[], captures: Square[]): void => {
    const nextCaptures = capturesFrom(position, current, new Set(captures));
    if (nextCaptures.length === 0) {
      const promotes = !isKing(position[current]) && inPromotionRow(player, current);
      results.push({ from, path: [...path], captures: [...captures], promotes });
      return;
    }

    for (const step of nextCaptures) {
      const landing = step.path[0];
      const victim = step.captures[0];
      const branch = position.slice();
      branch[current] = Piece.Empty;
      // Captured men remain physically present as blockers until turn end.
      branch[landing] = position[current];
      search(branch, landing, [...path, landing], [...captures, victim]);
    }
  };
  search([...board], from, [], []);
  return results;
}

function rawCaptures(state: GameState, player: Player): Move[] {
  const result: Move[] = [];
  for (let square = 0; square < BOARD_CELLS; square += 1) {
    if (playerForPiece(state.board[square]) === player) result.push(...completeCaptures(state.board, square, player));
  }
  return result;
}

function quietMoves(state: GameState, player: Player): Move[] {
  const result: Move[] = [];
  for (let from = 0; from < BOARD_CELLS; from += 1) {
    const piece = state.board[from];
    if (playerForPiece(piece) !== player) continue;
    const { row, column } = coordinatesOf(from);
    if (!isKing(piece)) {
      const dr = player === 'ivory' ? -1 : 1;
      for (const dc of [-1, 1]) {
        const r = row + dr;
        const c = column + dc;
        if (inBounds(r, c)) {
          const to = r * BOARD_SIZE + c;
          if (isPlayable(to) && state.board[to] === Piece.Empty) result.push({ from, path: [to], captures: [], promotes: inPromotionRow(player, to) });
        }
      }
      continue;
    }
    for (const [dr, dc] of DIRECTIONS) {
      let r = row + dr;
      let c = column + dc;
      while (inBounds(r, c)) {
        const to = r * BOARD_SIZE + c;
        if (state.board[to] !== Piece.Empty) break;
        if (isPlayable(to)) result.push({ from, path: [to], captures: [], promotes: false });
        r += dr;
        c += dc;
      }
    }
  }
  return result;
}

export function legalMoves(state: GameState, player: Player = state.currentPlayer): Move[] {
  if (state.status.type !== 'playing') return [];
  const captures = rawCaptures(state, player);
  const moves = captures.length ? captures : quietMoves(state, player);
  return moves.sort((a, b) => moveKey(a).localeCompare(moveKey(b)));
}

export function legalMovesFrom(state: GameState, from: Square): Move[] {
  if (!Number.isInteger(from) || from < 0 || from >= BOARD_CELLS) return [];
  return legalMoves(state).filter((move) => move.from === from);
}

export function isLegalMove(state: GameState, candidate: Move): boolean {
  const key = moveKey(candidate);
  return legalMoves(state).some((move) => moveKey(move) === key);
}

export function statusOf(state: GameState): GameStatus {
  return state.status;
}

function evaluateStatus(board: readonly PieceCode[], nextPlayer: Player, drawPlyCount: number, rules: RuleConfig): GameStatus {
  const nextHasPieces = board.some((piece) => playerForPiece(piece) === nextPlayer);
  if (!nextHasPieces) return { type: 'won', winner: opponentOf(nextPlayer), reason: 'elimination' };

  const provisional = freezeState({ board, currentPlayer: nextPlayer, drawPlyCount, status: { type: 'playing' }, ply: 0 }, rules.version);
  if (rawCaptures(provisional, nextPlayer).length === 0 && quietMoves(provisional, nextPlayer).length === 0) {
    return { type: 'won', winner: opponentOf(nextPlayer), reason: 'blockade' };
  }

  const anyMen = board.some((piece) => piece === Piece.IvoryMan || piece === Piece.EbonyMan);
  if (!anyMen) return { type: 'draw', reason: 'king-only' };
  if (drawPlyCount >= rules.drawPlyLimit) return { type: 'draw', reason: 'fifty-ply' };
  return { type: 'playing' };
}

export function applyMove(state: GameState, move: Move, rules: RuleConfig = DEFAULT_RULES): GameState {
  if (state.ruleVersion !== rules.version) throw new GameError('RULE_VERSION_MISMATCH', 'Game state and engine rules have different versions.');
  if (state.status.type !== 'playing') throw new GameError('GAME_OVER', 'The game is already over.');
  if (!move || !Array.isArray(move.path) || !Array.isArray(move.captures) || move.path.length === 0) {
    throw new GameError('INVALID_MOVE', 'A move must include at least one landing square.');
  }
  if (!isLegalMove(state, move)) throw new GameError('ILLEGAL_MOVE', 'That move is not legal. Captures are compulsory and capture chains must be completed.');

  const board = [...state.board];
  let piece = board[move.from];
  board[move.from] = Piece.Empty;
  const destination = move.path[move.path.length - 1];
  for (const landing of move.path) {
    // Path squares may include the vacated origin, but not a still-present captured piece.
    if (landing !== destination && board[landing] !== Piece.Empty) {
      // A landing square can be revisited in a capture path only after the moving piece left it.
      throw new GameError('ILLEGAL_MOVE', 'The capture path crosses an occupied landing square.');
    }
  }
  for (const victim of move.captures) board[victim] = Piece.Empty;
  if (move.promotes) piece = kingFor(state.currentPlayer);
  board[destination] = piece;

  const nextPlayer = opponentOf(state.currentPlayer);
  const quietKingMove = move.captures.length === 0 && isKing(state.board[move.from]);
  const drawPlyCount = move.captures.length > 0 || !isKing(state.board[move.from]) ? 0 : state.drawPlyCount + 1;
  const status = evaluateStatus(board, nextPlayer, drawPlyCount, rules);
  const prior = snapshotOf(state);
  return freezeState({ board, currentPlayer: nextPlayer, drawPlyCount, status, ply: state.ply + 1 }, rules.version, [...state.undoStack, prior]);
}

export function undo(state: GameState): GameState {
  if (state.undoStack.length === 0) throw new GameError('NO_UNDO', 'There is no completed move to undo.');
  const previous = state.undoStack[state.undoStack.length - 1];
  return freezeState(previous, state.ruleVersion, state.undoStack.slice(0, -1));
}

interface SerializedGame {
  readonly schema: 1;
  readonly ruleVersion: string;
  readonly board: number[];
  readonly currentPlayer: Player;
  readonly drawPlyCount: number;
  readonly status: GameStatus;
  readonly ply: number;
  readonly undoStack: PositionSnapshot[];
}

export function serialize(state: GameState): string {
  return JSON.stringify({
    schema: 1,
    ruleVersion: state.ruleVersion,
    board: [...state.board],
    currentPlayer: state.currentPlayer,
    drawPlyCount: state.drawPlyCount,
    status: state.status,
    ply: state.ply,
    undoStack: state.undoStack.map((snapshot) => ({ ...snapshot, board: [...snapshot.board] })),
  } satisfies SerializedGame);
}

export function deserialize(value: string, rules: RuleConfig = DEFAULT_RULES): GameState {
  let data: SerializedGame;
  try { data = JSON.parse(value) as SerializedGame; } catch { throw new GameError('INVALID_STATE', 'Saved game is not valid JSON.'); }
  if (!data || data.schema !== 1 || data.ruleVersion !== rules.version) throw new GameError('RULE_VERSION_MISMATCH', 'Saved game uses an unsupported schema or rules version.');
  const validSnapshot = (snapshot: PositionSnapshot) => Array.isArray(snapshot.board)
    && snapshot.board.length === BOARD_CELLS
    && snapshot.board.every((piece) => Number.isInteger(piece) && piece >= Piece.Empty && piece <= Piece.EbonyKing)
    && (snapshot.currentPlayer === 'ivory' || snapshot.currentPlayer === 'ebony')
    && Number.isInteger(snapshot.drawPlyCount) && snapshot.drawPlyCount >= 0
    && Number.isInteger(snapshot.ply) && snapshot.ply >= 0
    && !!snapshot.status && ['playing', 'won', 'draw'].includes(snapshot.status.type);
  if (!validSnapshot(data) || !Array.isArray(data.undoStack) || !data.undoStack.every(validSnapshot)) {
    throw new GameError('INVALID_STATE', 'Saved game state is malformed.');
  }
  return freezeState(data, rules.version, data.undoStack);
}

export interface DaamEngine {
  readonly rules: RuleConfig;
  createInitialState(): GameState;
  legalMoves(state: GameState, player?: Player): Move[];
  legalMovesFrom(state: GameState, from: Square): Move[];
  isLegalMove(state: GameState, move: Move): boolean;
  applyMove(state: GameState, move: Move): GameState;
  undo(state: GameState): GameState;
  statusOf(state: GameState): GameStatus;
  serialize(state: GameState): string;
  deserialize(value: string): GameState;
  moveKey(move: Move): string;
}

export function createEngine(rules: RuleConfig = DEFAULT_RULES): DaamEngine {
  assertRules(rules);
  const frozenRules = Object.freeze({ ...rules });
  return Object.freeze({
    rules: frozenRules,
    createInitialState: () => createInitialState(frozenRules),
    legalMoves,
    legalMovesFrom,
    isLegalMove,
    applyMove: (state: GameState, move: Move) => applyMove(state, move, frozenRules),
    undo,
    statusOf,
    serialize,
    deserialize: (value: string) => deserialize(value, frozenRules),
    moveKey,
  });
}

export { algebraicOf, coordinatesOf, isPlayable, moveKey };
