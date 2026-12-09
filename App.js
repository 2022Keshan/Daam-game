import React, { useMemo, useState } from 'react';
import { SafeAreaView, StatusBar, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { createEngine, Piece, algebraicOf, type GameState, type Move, type Square } from './src/core';

const engine = createEngine();
const COLORS = { ivory: '#ead9b8', ebony: '#343943' };
const DARK = '#665348';
const LIGHT = '#e8dfcb';

export default function App() {
  const { width, height } = useWindowDimensions();
  const boardSize = Math.min(width - 24, height * 0.58, 540);
  const cellSize = boardSize / 12;
  const [game, setGame] = useState<GameState>(() => engine.createInitialState());
  const [selected, setSelected] = useState<Square | null>(null);
  const [path, setPath] = useState<Square[]>([]);
  const moves = useMemo(() => engine.legalMoves(game), [game]);
  const counts = useMemo(() => game.board.reduce((sum, code) => {
    if (code === Piece.IvoryMan || code === Piece.IvoryKing) sum.ivory += 1;
    if (code === Piece.EbonyMan || code === Piece.EbonyKing) sum.ebony += 1;
    return sum;
  }, { ivory: 0, ebony: 0 }), [game]);

  const pathMoves = selected === null ? [] : moves.filter((move) => move.from === selected && path.every((square, index) => move.path[index] === square));
  const nextTargets = [...new Set(pathMoves.map((move) => move.path[path.length]).filter((square): square is number => square !== undefined))];
  const canUndo = game.undoStack.length > 0;

  const reset = () => {
    setGame(engine.createInitialState());
    setSelected(null);
    setPath([]);
  };

  const tapSquare = (square: Square) => {
    if (game.status.type !== 'playing') return;
    if (selected !== null && nextTargets.includes(square)) {
      const nextPath = [...path, square];
      const matching = pathMoves.filter((move) => move.path.length === nextPath.length && move.path.every((part, index) => part === nextPath[index]));
      if (matching.length) {
        setGame(engine.applyMove(game, matching[0]));
        setSelected(null);
        setPath([]);
      } else {
        setPath(nextPath);
      }
      return;
    }
    const ownPiece = game.board[square];
    const isOwn = game.currentPlayer === 'ivory'
      ? ownPiece === Piece.IvoryMan || ownPiece === Piece.IvoryKing
      : ownPiece === Piece.EbonyMan || ownPiece === Piece.EbonyKing;
    if (isOwn && moves.some((move) => move.from === square)) {
      setSelected(square);
      setPath([]);
    } else {
      setSelected(null);
      setPath([]);
    }
  };

  let turnMessage = `${game.currentPlayer === 'ivory' ? 'Ivory' : 'Ebony'} to move`;
  if (game.status.type === 'won') turnMessage = `${game.status.winner === 'ivory' ? 'Ivory' : 'Ebony'} wins by ${game.status.reason}`;
  if (game.status.type === 'draw') turnMessage = `Draw · ${game.status.reason === 'king-only' ? 'king-only position' : '50-ply rule'}`;
  const isCaptureTurn = moves.some((move) => move.captures.length > 0);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.kicker}>SRI LANKA CHECKERS</Text>
            <Text style={styles.title}>Dām</Text>
            <Text style={styles.subtitle}>12 × 12 · Flying kings · Pass and play</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" onPress={reset} style={styles.actionButton}><Text style={styles.actionText}>New game</Text></TouchableOpacity>
        </View>
        <View style={styles.statusCard}>
          <Text style={styles.turn}>{turnMessage}</Text>
          <Text style={styles.counts}>Ivory {counts.ivory}  ·  Ebony {counts.ebony}</Text>
        </View>
        {game.status.type === 'playing' && (
          <Text style={styles.instruction}>{path.length ? 'Continue the required capture chain' : isCaptureTurn ? 'Capture is compulsory' : 'Select a piece, then a highlighted square'}</Text>
        )}
        <View style={[styles.board, { width: boardSize, height: boardSize }]}>
          {game.board.map((piece, square) => {
            const row = Math.floor(square / 12);
            const column = square % 12;
            const playable = (row + column) % 2 === 0;
            const isSelected = selected === square;
            const isTarget = nextTargets.includes(square);
            const isCaptured = pathMoves.some((move) => move.path.length > path.length && move.captures.slice(0, path.length).some((captured) => captured === square));
            const isIvory = piece === Piece.IvoryMan || piece === Piece.IvoryKing;
            const isKing = piece === Piece.IvoryKing || piece === Piece.EbonyKing;
            return (
              <TouchableOpacity
                key={square}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={`${algebraicOf(square)}${piece ? ` ${isIvory ? 'Ivory' : 'Ebony'} ${isKing ? 'king' : 'man'}` : ''}${isTarget ? ', legal destination' : ''}`}
                onPress={() => tapSquare(square)}
                style={[styles.square, { width: cellSize, height: cellSize, backgroundColor: playable ? DARK : LIGHT }, isSelected && styles.selectedSquare]}
              >
                {piece !== Piece.Empty && (
                  <View style={[styles.piece, { backgroundColor: isIvory ? COLORS.ivory : COLORS.ebony }, isIvory ? styles.ivoryPiece : styles.ebonyPiece, isKing && styles.kingPiece]}>
                    {isKing ? <Text style={[styles.kingLabel, { color: isIvory ? '#493c2e' : '#fff3de' }]}>D</Text> : null}
                  </View>
                )}
                {isTarget ? <View pointerEvents="none" style={styles.destination} /> : null}
                {isCaptured && piece !== Piece.Empty ? <View pointerEvents="none" style={styles.captureMark} /> : null}
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.controls}>
          <TouchableOpacity accessibilityRole="button" disabled={!canUndo} onPress={() => { if (canUndo) setGame(engine.undo(game)); setSelected(null); setPath([]); }} style={[styles.actionButton, !canUndo && styles.disabled]}><Text style={styles.actionText}>Undo</Text></TouchableOpacity>
          <Text style={styles.counter}>No-progress: {game.drawPlyCount}/50</Text>
        </View>
        <Text style={styles.help}>Men move forward and capture in either direction. A capture chain must be completed with the same piece; captured pieces remain blocking until the turn ends. Reach the far row to become a flying king.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#171a20' },
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 6 },
  header: { width: '100%', maxWidth: 540, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  headerText: { flexShrink: 1 },
  kicker: { color: '#dfa987', fontSize: 9, letterSpacing: 1.4, fontWeight: '800' },
  title: { color: '#f3f0e9', fontSize: 27, fontWeight: '900' },
  subtitle: { color: '#b6bbc5', fontSize: 11 },
  statusCard: { width: '100%', maxWidth: 540, minHeight: 44, paddingHorizontal: 12, borderRadius: 9, borderWidth: 1, borderColor: '#343a45', backgroundColor: '#20242c', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 },
  turn: { color: '#f3f0e9', fontWeight: '800', fontSize: 13, flexShrink: 1 },
  counts: { color: '#c4c9d2', fontWeight: '600', fontSize: 11, marginLeft: 8 },
  instruction: { color: '#f0ce84', fontSize: 11, fontWeight: '700', minHeight: 18, marginBottom: 4 },
  board: { flexDirection: 'row', flexWrap: 'wrap', borderWidth: 4, borderColor: '#101217', borderRadius: 4, overflow: 'hidden', elevation: 8 },
  square: { alignItems: 'center', justifyContent: 'center', position: 'relative' },
  selectedSquare: { borderWidth: 2, borderColor: '#ffe66d' },
  piece: { width: '77%', height: '77%', borderRadius: 100, alignItems: 'center', justifyContent: 'center', zIndex: 1, elevation: 3 },
  ivoryPiece: { borderWidth: 1.5, borderColor: '#fff9e8', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 2, shadowOffset: { width: 0, height: 2 } },
  ebonyPiece: { borderWidth: 1.5, borderColor: '#aeb4c0', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 2, shadowOffset: { width: 0, height: 2 } },
  kingPiece: { borderWidth: 2.5, borderColor: '#ffd95c' },
  kingLabel: { fontWeight: '900', fontSize: 13 },
  destination: { position: 'absolute', width: '22%', aspectRatio: 1, borderRadius: 50, backgroundColor: '#d7ed9c' },
  captureMark: { position: 'absolute', inset: 3, borderWidth: 1, borderColor: '#ff8068', borderRadius: 50, zIndex: 2 },
  controls: { width: '100%', maxWidth: 540, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 7 },
  actionButton: { backgroundColor: '#292e38', borderColor: '#596170', borderWidth: 1, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12 },
  actionText: { color: '#f3f0e9', fontWeight: '700', fontSize: 12 },
  disabled: { opacity: 0.4 },
  counter: { color: '#b6bbc5', fontSize: 11 },
  help: { width: '100%', maxWidth: 540, color: '#b6bbc5', fontSize: 10, lineHeight: 14, marginTop: 6 },
});
