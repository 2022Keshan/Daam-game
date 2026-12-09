import type { RuleConfig } from './types';

export const DEFAULT_RULES: RuleConfig = Object.freeze({
  version: 'sri-lanka-checkers-1.0.0',
  boardSize: 12,
  playableParity: 0,
  initialRowsPerPlayer: 5,
  drawPlyLimit: 50,
});
