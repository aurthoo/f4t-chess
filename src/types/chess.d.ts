// Minimal type declarations for chess.js (https://github.com/jhlywa/chess.js)
// Only types actually used by this codebase

export type Color = 'w' | 'b';
export type PieceSymbol = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type Square = string; // e.g., 'e2', 'e4'

export interface Move {
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
  san?: string;
  captured?: PieceSymbol;
  piece?: PieceSymbol;
  color?: Color;
  flags?: string;
  big?: boolean;
}

export interface BoardPiece {
  type: PieceSymbol;
  color: Color;
  square: Square;
}

export interface ChessInstance {
  new (fen?: string): ChessInstance;
  load(fen: string): boolean;
  loadPgn(pgn: string): void;
  reset(): void;
  fen(): string;
  pgn(options?: { max_width?: number; newline_char?: string }): string;
  turn(): Color | null;
  board(): (BoardPiece | null)[][];
  history(options?: { verbose?: boolean }): Move[];
  moves(options?: { square?: Square; verbose?: boolean }): Move[] | Square[];
  isGameOver(): boolean;
  isCheckmate(): boolean;
  isDraw(): boolean;
  isStalemate(): boolean;
  isThreefoldRepetition(): boolean;
  isInsufficientMaterial(): boolean;
  isFiftyMoves(): boolean;
  isCheck(): boolean;
  move(move: Move | string, options?: { sloppy?: boolean }): Move | null;
  get(square: Square): BoardPiece | null;
  put(piece: { type: PieceSymbol; color: Color }, square: Square): boolean;
  remove(square: Square): BoardPiece | null;
  clear(): void;
  validateFen(fen: string): { valid: boolean; error_number: number; error: string };
  loadFen(fen: string): boolean; // alias for load
}

export const Chess: ChessInstance;
export default Chess;
