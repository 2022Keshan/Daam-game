# Game rules

This document is the approved Sri Lanka Checkers rules reference (version `sri-lanka-checkers-1.0.0`). The engine must follow this variant, not another draughts ruleset.

- The board is 12×12. A square is playable when `(row + column) % 2 === 0`.
- Ebony begins in rows 0–4; Ivory begins in rows 7–11. Each side has 30 men. Ivory moves first.
- Internal rows run top to bottom (0–11), columns left to right (0–11). Ivory advances toward row 0; Ebony toward row 11.
- Men move one playable diagonal square forward, and capture an adjacent enemy in any diagonal direction by jumping to the empty square behind it.
- Kings move any unobstructed distance diagonally. A flying king captures the first enemy on a diagonal and may land on any empty square beyond it.
- Captures are compulsory across the current player's entire army. Any complete capture chain is allowed; longest capture is not required. The same piece must continue while a capture remains.
- Captured pieces stay on their original squares as blockers until the chain ends and cannot be captured twice in that chain. The moving piece's origin is vacated and may be revisited.
- A man remains a man throughout its capture chain and promotes only if its final square is the opponent's back row.
- Win by eliminating all enemy pieces or leaving the opponent with no legal move. These wins take precedence over draws.
- Draw immediately when no men remain, or after 50 completed plies without a capture or man move. Threefold repetition is not a draw.
- Undo restores the complete prior state. The rules engine is pure TypeScript and independent of UI code.
