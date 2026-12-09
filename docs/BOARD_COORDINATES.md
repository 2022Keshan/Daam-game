# Board coordinates

- Internal array index is `row * 12 + column`.
- Internal row 0 is the top; row 11 is the bottom. Column 0 is `a`; column 11 is `l`.
- Algebraic rank is `12 - row`; examples: `a12` → index 0, `f7` → 65, `a1` → 132.
- Playable parity is even: `(row + column) % 2 === 0`.
- Therefore `a12` and `l1` are playable, while `l12` and `a1` are not.
- Ivory sits at the bottom and moves to decreasing row numbers. Ebony sits at the top and moves to increasing row numbers.
- The UI displays rows in internal order: top (rank 12) first, bottom (rank 1) last.
