export const BOARD_SIZE = 12;
export const BOARD_CELLS = BOARD_SIZE * BOARD_SIZE;
export const DRAW_PLY_LIMIT = 50;

export const Piece = {
  Empty: 0,
  IvoryMan: 1,
  IvoryKing: 2,
  EbonyMan: 3,
  EbonyKing: 4,
} as const;

export type PieceCode = (typeof Piece)[keyof typeof Piece];
export type Player = 'ivory' | 'ebony';
export type Square = number;
export type GameStatus =
  | { type: 'playing' }
  | { type: 'won'; winner: Player; reason: 'elimination' | 'blockade' }
  | { type: 'draw'; reason: 'king-only' | 'fifty-ply' };

export interface Move {
  readonly from: Square;
  readonly path: readonly Square[];
  readonly captures: readonly Square[];
  readonly promotes: boolean;
}

export interface RuleConfig {
  readonly version: string;
  readonly boardSize: number;
  readonly playableParity: 0 | 1;
  readonly initialRowsPerPlayer: number;
  readonly drawPlyLimit: number;
}

export interface PositionSnapshot {
  readonly board: readonly PieceCode[];
  readonly currentPlayer: Player;
  readonly drawPlyCount: number;
  readonly status: GameStatus;
  readonly ply: number;
}

export interface GameState extends PositionSnapshot {
  readonly ruleVersion: string;
  readonly undoStack: readonly PositionSnapshot[];
}

export type MoveErrorCode =
  | 'GAME_OVER'
  | 'INVALID_MOVE'
  | 'ILLEGAL_MOVE'
  | 'NO_UNDO'
  | 'INVALID_STATE'
  | 'RULE_VERSION_MISMATCH';

export class GameError extends Error {
  readonly code: MoveErrorCode;
  constructor(code: MoveErrorCode, message: string) {
    super(message);
    this.name = 'GameError';
    this.code = code;
  }
}

export function playerForPiece(piece: PieceCode): Player | null {
  if (piece === Piece.IvoryMan || piece === Piece.IvoryKing) return 'ivory';
  if (piece === Piece.EbonyMan || piece === Piece.EbonyKing) return 'ebony';
  return null;
}

export function isKing(piece: PieceCode): boolean {
  return piece === Piece.IvoryKing || piece === Piece.EbonyKing;
}

export function kingFor(player: Player): PieceCode {
  return player === 'ivory' ? Piece.IvoryKing : Piece.EbonyKing;
}

export function manFor(player: Player): PieceCode {
  return player === 'ivory' ? Piece.IvoryMan : Piece.EbonyMan;
}

export function opponentOf(player: Player): Player {
  return player === 'ivory' ? 'ebony' : 'ivory';
}

export function indexOf(row: number, column: number): Square {
  if (!Number.isInteger(row) || !Number.isInteger(column) || row < 0 || row >= BOARD_SIZE || column < 0 || column >= BOARD_SIZE) {
    throw new RangeError(`Invalid board coordinates: row ${row}, column ${column}`);
  }
  return row * BOARD_SIZE + column;
}

export function coordinatesOf(square: Square): { row: number; column: number } {
  if (!Number.isInteger(square) || square < 0 || square >= BOARD_CELLS) {
    throw new RangeError(`Invalid square index: ${square}`);
  }
  return { row: Math.floor(square / BOARD_SIZE), column: square % BOARD_SIZE };
}

export function algebraicOf(square: Square): string {
  const { row, column } = coordinatesOf(square);
  return `${String.fromCharCode(97 + column)}${BOARD_SIZE - row}`;
}

export function squareOfAlgebraic(value: string): Square {
  const match = /^([a-l])(1[0-2]|[1-9])$/i.exec(value.trim());
  if (!match) throw new RangeError(`Invalid square notation: ${value}`);
  const column = match[1].toLowerCase().charCodeAt(0) - 97;
  const row = BOARD_SIZE - Number(match[2]);
  return indexOf(row, column);
}

export function isPlayable(square: Square, parity: 0 | 1 = 0): boolean {
  const { row, column } = coordinatesOf(square);
  return (row + column) % 2 === parity;
}

export function moveKey(move: Move): string {
  return `${move.from}:${move.path.join(',')}:${move.captures.join(',')}:${move.promotes ? 1 : 0}`;
}
