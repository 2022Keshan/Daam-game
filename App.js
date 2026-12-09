import React, { useCallback, useMemo, useState } from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';

const SIZE = 12;
const PLAYERS = ['Red', 'Ivory'];
const COLORS = ['#d65b45', '#e9d8b8'];
const DARK_SQUARE = '#665348';
const LIGHT_SQUARE = '#e8dfcb';

const inBounds = (row, col) => row >= 0 && row < SIZE && col >= 0 && col < SIZE;
const isDarkSquare = (row, col) => (row + col) % 2 === 1;

function createInitialBoard() {
  const board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      if (isDarkSquare(row, col)) board[row][col] = { player: 0, king: false };
    }
  }
  for (let row = SIZE - 5; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      if (isDarkSquare(row, col)) board[row][col] = { player: 1, king: false };
    }
  }
  return board;
}

function getMoves(board, row, col) {
  const piece = board[row][col];
  if (!piece) return [];
  const directions = piece.king
    ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
    : [[piece.player === 0 ? 1 : -1, -1], [piece.player === 0 ? 1 : -1, 1]];
  const moves = [];

  for (const [dr, dc] of directions) {
    let nextRow = row + dr;
    let nextCol = col + dc;

    if (!piece.king) {
      if (!inBounds(nextRow, nextCol)) continue;
      const occupant = board[nextRow][nextCol];
      if (!occupant) {
        moves.push({ row: nextRow, col: nextCol, capture: null });
      } else if (occupant.player !== piece.player) {
        const landingRow = nextRow + dr;
        const landingCol = nextCol + dc;
        if (inBounds(landingRow, landingCol) && !board[landingRow][landingCol]) {
          moves.push({ row: landingRow, col: landingCol, capture: { row: nextRow, col: nextCol } });
        }
      }
      continue;
    }

    // A flying Dama travels through empty squares and may land anywhere beyond
    // the first opposing piece on a diagonal.
    let opponent = null;
    while (inBounds(nextRow, nextCol)) {
      const occupant = board[nextRow][nextCol];
      if (!occupant) {
        moves.push({ row: nextRow, col: nextCol, capture: opponent });
      } else {
        if (opponent || occupant.player === piece.player) break;
        opponent = { row: nextRow, col: nextCol };
      }
      nextRow += dr;
      nextCol += dc;
    }
  }
  return moves;
}

function getPieceCounts(board) {
  const counts = [0, 0];
  board.forEach((row) => row.forEach((piece) => {
    if (piece) counts[piece.player] += 1;
  }));
  return counts;
}

function getAllMoves(board, player) {
  const moves = [];
  board.forEach((row, r) => row.forEach((piece, c) => {
    if (piece?.player === player) moves.push(...getMoves(board, r, c));
  }));
  return moves;
}

export default function App() {
  const { width } = useWindowDimensions();
  const boardSize = Math.min(width - 28, 520);
  const cellSize = boardSize / SIZE;
  const [board, setBoard] = useState(createInitialBoard);
  const [currentPlayer, setCurrentPlayer] = useState(0);
  const [selected, setSelected] = useState(null);
  const [winner, setWinner] = useState(null);

  const selectedMoves = useMemo(() => selected
    ? getMoves(board, selected.row, selected.col)
    : [], [board, selected]);
  const destinationKeys = useMemo(
    () => new Set(selectedMoves.map((move) => `${move.row},${move.col}`)),
    [selectedMoves],
  );
  const counts = useMemo(() => getPieceCounts(board), [board]);

  const resetGame = useCallback(() => {
    setBoard(createInitialBoard());
    setCurrentPlayer(0);
    setSelected(null);
    setWinner(null);
  }, []);

  const onSquarePress = (row, col) => {
    if (winner || !isDarkSquare(row, col)) return;

    const move = selectedMoves.find((candidate) => candidate.row === row && candidate.col === col);
    if (selected && move) {
      const nextBoard = board.map((line) => line.slice());
      const piece = { ...nextBoard[selected.row][selected.col] };
      nextBoard[selected.row][selected.col] = null;
      if (move.capture) nextBoard[move.capture.row][move.capture.col] = null;
      if (!piece.king && ((piece.player === 0 && move.row === SIZE - 1)
        || (piece.player === 1 && move.row === 0))) {
        piece.king = true;
      }
      nextBoard[move.row][move.col] = piece;

      const nextPlayer = 1 - currentPlayer;
      const nextCounts = getPieceCounts(nextBoard);
      if (nextCounts[nextPlayer] === 0 || getAllMoves(nextBoard, nextPlayer).length === 0) {
        setWinner(currentPlayer);
      }
      setBoard(nextBoard);
      setCurrentPlayer(nextPlayer);
      setSelected(null);
      return;
    }

    if (board[row][col]?.player === currentPlayer) {
      setSelected({ row, col });
    } else {
      setSelected(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.titleWrap}>
            <Text style={styles.kicker}>A CLASSIC SRI LANKAN GAME</Text>
            <Text style={styles.title}>Sri Lankan Dam</Text>
            <Text style={styles.subtitle}>12 × 12 · 30 pieces each · Flying Dama</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" onPress={resetGame} style={styles.newGameButton}>
            <Text style={styles.newGameText}>New game</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.turnRow}>
            <View style={[styles.turnDot, { backgroundColor: COLORS[winner ?? currentPlayer] }]} />
            <Text style={styles.turnText}>{winner === null ? `${PLAYERS[currentPlayer]} to move` : `${PLAYERS[winner]} wins!`}</Text>
          </View>
          <Text style={styles.countText}>Red {counts[0]}  ·  Ivory {counts[1]}</Text>
        </View>

        <View style={[styles.board, { width: boardSize, height: boardSize }]}>
          {board.map((line, row) => line.map((piece, col) => {
            const isSelected = selected?.row === row && selected?.col === col;
            const isDestination = destinationKeys.has(`${row},${col}`);
            return (
              <TouchableOpacity
                key={`${row}-${col}`}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel={`Row ${row + 1}, column ${col + 1}${piece ? `, ${PLAYERS[piece.player]}${piece.king ? ' Dama' : ' piece'}` : ''}${isDestination ? ', legal move' : ''}`}
                onPress={() => onSquarePress(row, col)}
                style={[
                  styles.square,
                  { width: cellSize, height: cellSize },
                  isDarkSquare(row, col) ? styles.darkSquare : styles.lightSquare,
                  isSelected && styles.selectedSquare,
                ]}
              >
                {piece ? (
                  <View style={[
                    styles.piece,
                    { backgroundColor: COLORS[piece.player] },
                    piece.player === 0 ? styles.redPiece : styles.ivoryPiece,
                    piece.king && styles.kingPiece,
                  ]}>
                    {piece.king ? <Text style={[styles.kingLabel, piece.player === 1 && styles.ivoryKingLabel]}>D</Text> : null}
                  </View>
                ) : null}
                {isDestination ? <View pointerEvents="none" style={styles.destinationDot} /> : null}
              </TouchableOpacity>
            );
          }))}
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerTitle}>How to play</Text>
          <Text style={styles.footerText}>Tap a piece, then a highlighted square. Regular pieces move and capture forward. Reach the opposite edge to become a flying Dama.</Text>
          <Text style={styles.footerText}>Captures are optional. Win by taking all opposing pieces or leaving them with no legal moves.</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#171a20' },
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  header: { width: '100%', maxWidth: 520, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  titleWrap: { flexShrink: 1, paddingRight: 8 },
  kicker: { color: '#dfa987', fontSize: 9, letterSpacing: 1.5, fontWeight: '800', marginBottom: 3 },
  title: { color: '#f3f0e9', fontSize: 25, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: '#b6bbc5', fontSize: 11, marginTop: 3 },
  newGameButton: { backgroundColor: '#292e38', borderColor: '#596170', borderWidth: 1, borderRadius: 9, paddingVertical: 9, paddingHorizontal: 11 },
  newGameText: { color: '#f3f0e9', fontWeight: '700', fontSize: 12 },
  infoCard: { width: '100%', maxWidth: 520, minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: '#343a45', backgroundColor: '#20242c', paddingHorizontal: 13, marginBottom: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  turnRow: { flexDirection: 'row', alignItems: 'center' },
  turnDot: { width: 10, height: 10, borderRadius: 5, marginRight: 8, borderWidth: 1, borderColor: '#ffffff70' },
  turnText: { color: '#f3f0e9', fontWeight: '800', fontSize: 14 },
  countText: { color: '#c4c9d2', fontSize: 12, fontWeight: '600' },
  board: { flexDirection: 'row', flexWrap: 'wrap', borderWidth: 4, borderColor: '#111318', borderRadius: 4, overflow: 'hidden', alignSelf: 'center', elevation: 8 },
  square: { alignItems: 'center', justifyContent: 'center', position: 'relative' },
  lightSquare: { backgroundColor: LIGHT_SQUARE },
  darkSquare: { backgroundColor: DARK_SQUARE },
  selectedSquare: { borderWidth: 2, borderColor: '#ffe66d' },
  piece: { width: '76%', height: '76%', borderRadius: 100, alignItems: 'center', justifyContent: 'center', zIndex: 1, elevation: 3 },
  redPiece: { borderWidth: 1.5, borderColor: '#ffd1c2', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 2, shadowOffset: { width: 0, height: 2 } },
  ivoryPiece: { borderWidth: 1.5, borderColor: '#fff9e8', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 2, shadowOffset: { width: 0, height: 2 } },
  kingPiece: { borderWidth: 2.5, borderColor: '#ffd95c' },
  kingLabel: { color: '#fff3de', fontWeight: '900', fontSize: 13 },
  ivoryKingLabel: { color: '#493c2e' },
  destinationDot: { position: 'absolute', width: '22%', aspectRatio: 1, borderRadius: 50, backgroundColor: '#d7ed9c' },
  footer: { width: '100%', maxWidth: 520, paddingTop: 12 },
  footerTitle: { color: '#f3f0e9', fontWeight: '800', fontSize: 13, marginBottom: 4 },
  footerText: { color: '#b6bbc5', fontSize: 11, lineHeight: 16, marginBottom: 2 },
});
