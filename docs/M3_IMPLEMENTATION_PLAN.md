# Implementation plan

## Milestone 1 — Pure TypeScript core

Implement the approved 12×12 position model, coordinate helpers, immutable state, deterministic complete-turn move generation, compulsory captures, flying kings, capture chains, deferred removal and promotion, wins/draws, undo, and serialization. Add focused tests.

## Milestone 2 — Expo UI integration

Use the core API for move generation and execution. Provide a board, piece selection, multi-capture path selection, current turn/status, counters, new game, and undo.

## Milestone 3 — Validation and polish

Run typecheck, lint, Jest, Expo Doctor, and Android export on a machine with dependencies installed; fix findings without changing the rules or upgrading Expo patch versions without approval.

Current implementation is delivered on `develop`; validation status must be recorded only after actually running checks.
