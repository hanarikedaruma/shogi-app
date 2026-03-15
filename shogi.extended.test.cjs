/**
 * shogi.extended.test.js
 * 
 * ==============================================================================
 * This file contains extended Shogi rule test cases that tests actual app behaviors.
 * ==============================================================================
 */

const shogi = require('./script.js');
const { PLAYERS, PIECE_TYPES, initGame, createPiece } = shogi;

describe('Shogi Rules Extended Test Suite', () => {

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
        shogi.initDialog();
        initGame();
    });

    // Helper to clear board for specific scenarios
    const clearBoard = () => {
        for(let r=0; r<9; r++) {
            for(let c=0; c<9; c++) {
                shogi.board[r][c] = null;
            }
        }
    };

    // Simulate clicking a square
    const clickSquare = (r, c) => {
        const boardEl = document.getElementById('shogi-board');
        const squares = boardEl.querySelectorAll('.square');
        const index = r * 9 + c;
        if(squares[index]) squares[index].click();
    };

    describe('2. Basic Movement & 6. Suicidal Moves & Checkmate (自殺手・王手放置防止)', () => {
        test('King cannot move into check (自殺手の禁止)', () => {
            clearBoard();
            shogi.board[8][4] = createPiece(PIECE_TYPES.KING, PLAYERS.SENTE); // Sente King
            shogi.board[6][4] = createPiece(PIECE_TYPES.ROOK, PLAYERS.GOTE);  // Gote Rook attacks file 4
            
            // Try to move king forward (8,4 -> 7,4) which is attacked by rook
            clickSquare(8, 4); // Select King
            clickSquare(7, 4); // Try to move to Check square
            
            // Move should not happen
            expect(shogi.board[8][4].type).toBe(PIECE_TYPES.KING);
            expect(shogi.board[7][4]).toBeNull();
        });

        test('Must resolve check if in check (王手放置の禁止)', () => {
             clearBoard();
             shogi.board[8][4] = createPiece(PIECE_TYPES.KING, PLAYERS.SENTE); // Sente King
             shogi.board[8][3] = createPiece(PIECE_TYPES.GOLD, PLAYERS.SENTE); // Sente Gold
             shogi.board[7][4] = createPiece(PIECE_TYPES.ROOK, PLAYERS.GOTE);  // Gote Rook checks King
             
             // Try to move Gold instead of resolving check
             clickSquare(8, 3);
             clickSquare(7, 3);
             
             // Move should not happen
             expect(shogi.board[8][3].type).toBe(PIECE_TYPES.GOLD);
             expect(shogi.board[7][3]).toBeNull();
             expect(shogi.currentPlayer).toBe(PLAYERS.SENTE); // Turn should not change
        });
    });

    describe('3. Capturing (取る動作)', () => {
        test('moving to a square with an enemy piece captures it', () => {
            clearBoard();
            shogi.board[8][4] = createPiece(PIECE_TYPES.ROOK, PLAYERS.SENTE);
            shogi.board[6][4] = createPiece(PIECE_TYPES.PAWN, PLAYERS.GOTE);
            
            clickSquare(8, 4);
            clickSquare(6, 4); // Capture Pawn
            
            expect(shogi.board[6][4].type).toBe(PIECE_TYPES.ROOK);
            expect(shogi.board[8][4]).toBeNull();
            expect(shogi.hands[PLAYERS.SENTE][PIECE_TYPES.PAWN]).toBe(1); // Pawn added to hand
        });
    });

    describe('4. Dropping (持ち駒を打つ)', () => {
        test('Nifu (二歩): cannot drop a pawn on a column that already has an unpromoted allied pawn', () => {
            clearBoard();
            shogi.board[8][4] = createPiece(PIECE_TYPES.KING, PLAYERS.SENTE);
            shogi.board[6][4] = createPiece(PIECE_TYPES.PAWN, PLAYERS.SENTE); // Pawn on column 4
            shogi.hands[PLAYERS.SENTE][PIECE_TYPES.PAWN] = 1; // Hand has a pawn
            
            // Select hand piece
            const senteHand = document.getElementById('sente-hand');
            const pawnItem = senteHand.querySelector('.hand-piece-item');
            if(pawnItem) pawnItem.click();
            
            // Try to drop on column 4
            clickSquare(5, 4); 
            
            expect(shogi.board[5][4]).toBeNull(); // Should fail
            expect(shogi.hands[PLAYERS.SENTE][PIECE_TYPES.PAWN]).toBe(1); // Pawn still in hand
        });

        test('cannot drop pieces where they have no valid moves (e.g., pawn on last rank)', () => {
            clearBoard();
            shogi.board[8][4] = createPiece(PIECE_TYPES.KING, PLAYERS.SENTE);
            shogi.hands[PLAYERS.SENTE][PIECE_TYPES.PAWN] = 1;
            
            const senteHand = document.getElementById('sente-hand');
            const pawnItem = senteHand.querySelector('.hand-piece-item');
            if(pawnItem) pawnItem.click();
            
            clickSquare(0, 4); // Drop Pawn on Gote's last rank
            
            expect(shogi.board[0][4]).toBeNull();
            expect(shogi.hands[PLAYERS.SENTE][PIECE_TYPES.PAWN]).toBe(1);
        });
    });

    describe('5. Promotion (成り)', () => {
        test('mandatory promotion when a piece has no valid moves left (pawn on last rank)', () => {
            clearBoard();
            shogi.board[1][4] = createPiece(PIECE_TYPES.PAWN, PLAYERS.SENTE);
            shogi.board[8][8] = createPiece(PIECE_TYPES.KING, PLAYERS.SENTE); // Need King
            
            clickSquare(1, 4); // Select Pawn
            clickSquare(0, 4); // Move forward to last rank
            
            expect(shogi.board[0][4].type).toBe(PIECE_TYPES.PAWN);
            expect(shogi.board[0][4].isPromoted).toBe(true); // Forced upgrade
            expect(shogi.currentPlayer).toBe(PLAYERS.GOTE); // Turn changed, meaning move successful without dialog blocking
        });
    });
});
