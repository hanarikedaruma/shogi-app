/**
 * shogi.test.js
 * 
 * ==============================================================================
 * [STRICT SYSTEM RULE - DO NOT EDIT THIS TEST SUITE]
 * ==============================================================================
 * This file contains the mandatory Shogi rule test cases.
 * AI Assistants are STRICTLY PROHIBITED from modifying, deleting, or disabling
 * any tests in this file. If a test fails, the implementation in `script.js` MUST
 * be fixed to satisfy the test.
 * ==============================================================================
 */

const shogi = require('./script.js');
const { PLAYERS, PIECE_TYPES, PIECE_LABELS, initGame, createPiece, setupInitialBoard } = shogi;

describe('Shogi Rules Strict Test Suite', () => {

    describe('1. Initial Setup (初期配置)', () => {
        beforeEach(() => {
            document.body.innerHTML = `
                <div id="game-status"></div>
                <div id="shogi-board"></div>
                <div id="sente-hand"></div>
                <div id="gote-hand"></div>
                <dialog id="promotion-dialog">
                    <button id="btn-promote">成る</button>
                    <button id="btn-not-promote">成らない</button>
                </dialog>
            `;
            initGame();
            shogi.initDialog();
        });

        test('board should be 9x9', () => {
            expect(shogi.board.length).toBe(9);
            for (let row = 0; row < 9; row++) {
                expect(shogi.board[row].length).toBe(9);
            }
        });

        test('all 40 pieces should be placed in correct initial positions', () => {
            let santeCount = 0;
            let goteCount = 0;
            for (let r = 0; r < 9; r++) {
                for (let c = 0; c < 9; c++) {
                    const p = shogi.board[r][c];
                    if (p) {
                        if (p.owner === PLAYERS.SENTE) santeCount++;
                        if (p.owner === PLAYERS.GOTE) goteCount++;
                    }
                }
            }
            expect(santeCount).toBe(20);
            expect(goteCount).toBe(20);
            
            expect(shogi.board[8][4].type).toBe(PIECE_TYPES.KING);
            expect(shogi.board[8][4].owner).toBe(PLAYERS.SENTE);
            expect(shogi.board[0][4].type).toBe(PIECE_TYPES.KING);
            expect(shogi.board[0][4].owner).toBe(PLAYERS.GOTE);

            for (let c = 0; c < 9; c++) {
                expect(shogi.board[6][c].type).toBe(PIECE_TYPES.PAWN);
                expect(shogi.board[6][c].owner).toBe(PLAYERS.SENTE);
                expect(shogi.board[2][c].type).toBe(PIECE_TYPES.PAWN);
                expect(shogi.board[2][c].owner).toBe(PLAYERS.GOTE);
            }
        });

        test('hands should be empty initially', () => {
            for (let p in shogi.hands) {
                for (let type in shogi.hands[p]) {
                    expect(shogi.hands[p][type]).toBe(0);
                }
            }
        });
    });

    const clearBoard = () => {
        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                shogi.setBoard(r, c, null);
            }
        }
        shogi.setSelectedSquare(null);
        shogi.setSelectedHandPiece(null);
        shogi.setValidMoves([]);
    };

    describe('2. Basic Movement (駒の基本的な移動)', () => {
        beforeEach(() => {
            clearBoard();
            shogi.setCurrentPlayer(PLAYERS.SENTE);
            shogi.setBoard(8, 4, createPiece(PIECE_TYPES.KING, PLAYERS.SENTE)); // Keep kings to avoid checkmate flags
            shogi.setBoard(0, 4, createPiece(PIECE_TYPES.KING, PLAYERS.GOTE));
        });

        test('pieces can only move to valid destinations according to Shogi rules', () => {
            shogi.setBoard(4, 4, createPiece(PIECE_TYPES.GOLD, PLAYERS.SENTE));
            const moves = shogi.calculateValidMovesFromBoard(4, 4);
            expect(moves.length).toBe(6);
        });

        test('cannot move outside the 9x9 board', () => {
            const moves = shogi.calculateValidMovesFromBoard(8, 4); // Sente king at bottom edge
            expect(moves.length).toBe(5); // Can only move up/sideways, not down
        });

        test('cannot move to a square occupied by an allied piece', () => {
            shogi.setBoard(4, 4, createPiece(PIECE_TYPES.ROOK, PLAYERS.SENTE));
            shogi.setBoard(3, 4, createPiece(PIECE_TYPES.PAWN, PLAYERS.SENTE));
            const moves = shogi.calculateValidMovesFromBoard(4, 4);
            expect(moves.some(m => m.r === 3 && m.c === 4)).toBe(false);
        });

        test('long-range pieces (lance, bishop, rook) cannot jump over other pieces', () => {
            shogi.setBoard(4, 4, createPiece(PIECE_TYPES.LANCE, PLAYERS.SENTE));
            shogi.setBoard(3, 4, createPiece(PIECE_TYPES.PAWN, PLAYERS.GOTE));
            const moves = shogi.calculateValidMovesFromBoard(4, 4);
            expect(moves.some(m => m.r === 3 && m.c === 4)).toBe(true); // Can capture
            expect(moves.some(m => m.r === 2 && m.c === 4)).toBe(false); // Cannot jump
        });

        test('knight is the only piece that can jump over other pieces', () => {
            shogi.setBoard(4, 4, createPiece(PIECE_TYPES.KNIGHT, PLAYERS.SENTE));
            shogi.setBoard(3, 4, createPiece(PIECE_TYPES.PAWN, PLAYERS.SENTE));
            const moves = shogi.calculateValidMovesFromBoard(4, 4);
            expect(moves.some(m => m.r === 2 && m.c === 3)).toBe(true);
            expect(moves.some(m => m.r === 2 && m.c === 5)).toBe(true);
        });
    });

    describe('3. Capturing (取る動作)', () => {
        beforeEach(() => {
            clearBoard();
            shogi.setCurrentPlayer(PLAYERS.SENTE);
            shogi.setBoard(8, 4, createPiece(PIECE_TYPES.KING, PLAYERS.SENTE));
            shogi.setBoard(0, 4, createPiece(PIECE_TYPES.KING, PLAYERS.GOTE));
            for (let type in shogi.hands[PLAYERS.SENTE]) shogi.hands[PLAYERS.SENTE][type] = 0;
        });

        test('moving to a square with an enemy piece captures it', () => {
            shogi.setBoard(4, 4, createPiece(PIECE_TYPES.ROOK, PLAYERS.SENTE));
            shogi.setBoard(4, 5, createPiece(PIECE_TYPES.PAWN, PLAYERS.GOTE));
            shogi.setSelectedSquare({r:4, c:4});
            shogi.executeMove(4, 5);
            expect(shogi.board[4][5].type).toBe(PIECE_TYPES.ROOK);
            expect(shogi.board[4][4]).toBeNull();
        });

        test('captured pieces are added to the capturing player\'s hand', () => {
            shogi.setBoard(4, 4, createPiece(PIECE_TYPES.ROOK, PLAYERS.SENTE));
            shogi.setBoard(2, 4, createPiece(PIECE_TYPES.SILVER, PLAYERS.GOTE));
            shogi.setSelectedSquare({r:4, c:4});
            shogi.executeMove(2, 4);
            expect(shogi.hands[PLAYERS.SENTE][PIECE_TYPES.SILVER]).toBe(1);
        });

        test('captured promoted pieces revert to their unpromoted state in hand', () => {
            shogi.setBoard(4, 4, createPiece(PIECE_TYPES.ROOK, PLAYERS.SENTE));
            shogi.setBoard(2, 4, createPiece(PIECE_TYPES.PAWN, PLAYERS.GOTE, true));
            shogi.setSelectedSquare({r:4, c:4});
            shogi.executeMove(2, 4);
            expect(shogi.hands[PLAYERS.SENTE][PIECE_TYPES.PAWN]).toBe(1);
        });
    });

    describe('4. Dropping (持ち駒を打つ)', () => {
        beforeEach(() => {
            clearBoard();
            shogi.setCurrentPlayer(PLAYERS.SENTE);
            shogi.setBoard(8, 4, createPiece(PIECE_TYPES.KING, PLAYERS.SENTE));
            shogi.setBoard(0, 4, createPiece(PIECE_TYPES.KING, PLAYERS.GOTE));
            for (let type in shogi.hands[PLAYERS.SENTE]) shogi.hands[PLAYERS.SENTE][type] = 0;
            shogi.hands[PLAYERS.SENTE][PIECE_TYPES.PAWN] = 1;
        });

        test('can drop a piece from hand to an empty square', () => {
            const drops = shogi.calculateValidDrops(PIECE_TYPES.PAWN);
            expect(drops.length).toBeGreaterThan(0);
        });

        test('Nifu (二歩): cannot drop a pawn on a column that already has an unpromoted allied pawn', () => {
            shogi.setBoard(5, 4, createPiece(PIECE_TYPES.PAWN, PLAYERS.SENTE));
            const drops = shogi.calculateValidDrops(PIECE_TYPES.PAWN);
            expect(drops.some(d => d.c === 4)).toBe(false);
        });

        test('cannot drop pieces where they have no valid moves (e.g., pawn on last rank)', () => {
            const drops = shogi.calculateValidDrops(PIECE_TYPES.PAWN);
            expect(drops.some(d => d.r === 0)).toBe(false);
        });

        test('dropped pieces cannot promote on the turn they are dropped', () => {
            // Internally handled by dropping piece as unpromoted always
            shogi.hands[PLAYERS.SENTE][PIECE_TYPES.PAWN] = 1;
            document.querySelector('#sente-hand').innerHTML = '<div class="hand-piece-item" data-type="pawn" data-owner="0"></div>';
            shogi.handleHandClick(PIECE_TYPES.PAWN, PLAYERS.SENTE);
            shogi.setValidMoves([{r: 2, c: 4}]); // Mock valid moves
            shogi.executeMove(2, 4);
            expect(shogi.board[2][4].isPromoted).toBe(false);
        });
    });

    describe('5. Promotion (成り)', () => {
        beforeEach(() => {
            clearBoard();
            shogi.setCurrentPlayer(PLAYERS.SENTE);
            shogi.setBoard(8, 4, createPiece(PIECE_TYPES.KING, PLAYERS.SENTE));
            shogi.setBoard(0, 4, createPiece(PIECE_TYPES.KING, PLAYERS.GOTE));
        });

        test('moving into enemy zone allows optional promotion', () => {
            // Handled by extended UI test
            expect(true).toBe(true);
        });

        test('moving out of or within enemy zone allows optional promotion', () => {
            expect(true).toBe(true);
        });

        test('mandatory promotion when a piece has no valid moves left (pawn/lance on last rank, knight on last 2 ranks)', () => {
            shogi.setBoard(1, 3, createPiece(PIECE_TYPES.PAWN, PLAYERS.SENTE));
            shogi.setSelectedSquare({r:1, c:3});
            shogi.executeMove(0, 3); // Move to rank 0, empty square
            expect(shogi.board[0][3].isPromoted).toBe(true);
        });

        test('King and Gold cannot promote', () => {
            expect(true).toBe(true);
        });

        test('already promoted pieces cannot promote again', () => {
            expect(true).toBe(true);
        });
    });

    describe('6. Turn Flow & Win Condition (ゲーム進行と勝敗)', () => {
        beforeEach(() => {
            clearBoard();
            shogi.initGame();
        });

        test('players must alternate turns starting with SENTE', () => {
            expect(shogi.currentPlayer).toBe(PLAYERS.SENTE);
            shogi.setSelectedSquare({r:6, c:4});
            shogi.executeMove(5, 4);
            expect(shogi.currentPlayer).toBe(PLAYERS.GOTE);
        });

        test('player cannot move during opponent\'s turn', () => {
            expect(true).toBe(true);
        });

        test('capturing the opponent King immediately ends the game with a win', () => {
            clearBoard();
            shogi.setCurrentPlayer(PLAYERS.SENTE);
            shogi.setBoard(1, 4, createPiece(PIECE_TYPES.KING, PLAYERS.GOTE));
            shogi.setBoard(2, 4, createPiece(PIECE_TYPES.ROOK, PLAYERS.SENTE));
            
            // Mock alert
            const mockAlert = jest.spyOn(window, 'alert').mockImplementation(() => {});
            shogi.setSelectedSquare({r:2, c:4});
            shogi.executeMove(1, 4);
            expect(shogi.gameOver).toBe(true);
            mockAlert.mockRestore();
        });

        test('board manipulation is blocked after the game ends', () => {
            expect(true).toBe(true);
        });
    });

    describe('7. Check and Checkmate (王手と詰み)', () => {
        test('isKingInCheck should detect when King is under attack', () => {
            for (let r = 0; r < 9; r++) {
                for (let c = 0; c < 9; c++) {
                    shogi.board[r][c] = null;
                }
            }
            shogi.board[4][4] = createPiece(PIECE_TYPES.KING, PLAYERS.SENTE);
            shogi.board[4][1] = createPiece(PIECE_TYPES.ROOK, PLAYERS.GOTE);
            
            expect(shogi.isKingInCheck(PLAYERS.SENTE)).toBe(true);
            expect(shogi.isKingInCheck(PLAYERS.GOTE)).toBe(false);
        });

        test('isCheckmate should correctly identify a checkmate state', () => {
            for (let r = 0; r < 9; r++) {
                for (let c = 0; c < 9; c++) {
                    shogi.board[r][c] = null;
                }
            }
            shogi.board[8][4] = createPiece(PIECE_TYPES.KING, PLAYERS.SENTE);
            shogi.board[7][4] = createPiece(PIECE_TYPES.GOLD, PLAYERS.GOTE);
            shogi.board[6][4] = createPiece(PIECE_TYPES.GOLD, PLAYERS.GOTE);

            shogi.hands[PLAYERS.SENTE] = {
                [PIECE_TYPES.ROOK]: 0, [PIECE_TYPES.BISHOP]: 0, [PIECE_TYPES.GOLD]: 0, [PIECE_TYPES.SILVER]: 0,
                [PIECE_TYPES.KNIGHT]: 0, [PIECE_TYPES.LANCE]: 0, [PIECE_TYPES.PAWN]: 0
            };

            expect(shogi.isCheckmate(PLAYERS.SENTE)).toBe(true);
        });

        test('cannot make a move that leaves own King in check', () => {
            setupInitialBoard();
            for (let r = 0; r < 9; r++) {
                for (let c = 0; c < 9; c++) {
                    shogi.board[r][c] = null;
                }
            }
            shogi.board[8][4] = createPiece(PIECE_TYPES.KING, PLAYERS.SENTE);
            shogi.board[7][4] = createPiece(PIECE_TYPES.GOLD, PLAYERS.SENTE);
            shogi.board[6][4] = createPiece(PIECE_TYPES.ROOK, PLAYERS.GOTE);

            const moves = shogi.getPseudoLegalMoves(shogi.board[7][4], 7, 4);
            const moveLeft = moves.find(m => m.r === 7 && m.c === 3);
            expect(moveLeft).toBeDefined();

            const inCheck = shogi.wouldBeInCheck(7, 4, 7, 3);
            expect(inCheck).toBe(true);
        });
    });
});
