// --- Shogi Constants and Enums ---
const PLAYERS = {
    SENTE: 0, // 先手 (下側)
    GOTE: 1   // 後手 (上側)
};

const PIECE_TYPES = {
    KING: 'king',     // 玉/王
    ROOK: 'rook',     // 飛
    BISHOP: 'bishop', // 角
    GOLD: 'gold',     // 金
    SILVER: 'silver', // 銀
    KNIGHT: 'knight', // 桂
    LANCE: 'lance',   // 香
    PAWN: 'pawn'      // 歩
};

const PIECE_LABELS = {
    [PIECE_TYPES.KING]: { unpromoted: '王', promoted: null, s_label: '王', g_label: '玉' },
    [PIECE_TYPES.ROOK]: { unpromoted: '飛', promoted: '竜' },
    [PIECE_TYPES.BISHOP]: { unpromoted: '角', promoted: '馬' },
    [PIECE_TYPES.GOLD]: { unpromoted: '金', promoted: null },
    [PIECE_TYPES.SILVER]: { unpromoted: '銀', promoted: '全' },
    [PIECE_TYPES.KNIGHT]: { unpromoted: '桂', promoted: '圭' },
    [PIECE_TYPES.LANCE]: { unpromoted: '香', promoted: '杏' },
    [PIECE_TYPES.PAWN]: { unpromoted: '歩', promoted: 'と' }
};

// Movement vectors (rowOffset, colOffset)
// SENTE moves up (-1), GOTE moves down (+1)
const MOVES = {
    STEP: 'step',
    LINE: 'line'
};

const PIECE_MOVES = {
    [PIECE_TYPES.KING]: {
        unpromoted: [{r:-1, c:-1}, {r:-1, c:0}, {r:-1, c:1}, {r:0, c:-1}, {r:0, c:1}, {r:1, c:-1}, {r:1, c:0}, {r:1, c:1}].map(v => ({...v, type: MOVES.STEP}))
    },
    [PIECE_TYPES.ROOK]: {
        unpromoted: [{r:-1, c:0}, {r:1, c:0}, {r:0, c:-1}, {r:0, c:1}].map(v => ({...v, type: MOVES.LINE})),
        promoted: [
            ...[{r:-1, c:0}, {r:1, c:0}, {r:0, c:-1}, {r:0, c:1}].map(v => ({...v, type: MOVES.LINE})),
            ...[{r:-1, c:-1}, {r:-1, c:1}, {r:1, c:-1}, {r:1, c:1}].map(v => ({...v, type: MOVES.STEP}))
        ]
    },
    [PIECE_TYPES.BISHOP]: {
        unpromoted: [{r:-1, c:-1}, {r:-1, c:1}, {r:1, c:-1}, {r:1, c:1}].map(v => ({...v, type: MOVES.LINE})),
        promoted: [
            ...[{r:-1, c:-1}, {r:-1, c:1}, {r:1, c:-1}, {r:1, c:1}].map(v => ({...v, type: MOVES.LINE})),
            ...[{r:-1, c:0}, {r:1, c:0}, {r:0, c:-1}, {r:0, c:1}].map(v => ({...v, type: MOVES.STEP}))
        ]
    },
    [PIECE_TYPES.GOLD]: {
        unpromoted: [{r:-1, c:-1}, {r:-1, c:0}, {r:-1, c:1}, {r:0, c:-1}, {r:0, c:1}, {r:1, c:0}].map(v => ({...v, type: MOVES.STEP}))
    },
    [PIECE_TYPES.SILVER]: {
        unpromoted: [{r:-1, c:-1}, {r:-1, c:0}, {r:-1, c:1}, {r:1, c:-1}, {r:1, c:1}].map(v => ({...v, type: MOVES.STEP})),
        promoted: [{r:-1, c:-1}, {r:-1, c:0}, {r:-1, c:1}, {r:0, c:-1}, {r:0, c:1}, {r:1, c:0}].map(v => ({...v, type: MOVES.STEP})) // Gold move
    },
    [PIECE_TYPES.KNIGHT]: {
        unpromoted: [{r:-2, c:-1}, {r:-2, c:1}].map(v => ({...v, type: MOVES.STEP})),
        promoted: [{r:-1, c:-1}, {r:-1, c:0}, {r:-1, c:1}, {r:0, c:-1}, {r:0, c:1}, {r:1, c:0}].map(v => ({...v, type: MOVES.STEP})) // Gold move
    },
    [PIECE_TYPES.LANCE]: {
        unpromoted: [{r:-1, c:0, type: MOVES.LINE}],
        promoted: [{r:-1, c:-1}, {r:-1, c:0}, {r:-1, c:1}, {r:0, c:-1}, {r:0, c:1}, {r:1, c:0}].map(v => ({...v, type: MOVES.STEP})) // Gold move
    },
    [PIECE_TYPES.PAWN]: {
        unpromoted: [{r:-1, c:0, type: MOVES.STEP}],
        promoted: [{r:-1, c:-1}, {r:-1, c:0}, {r:-1, c:1}, {r:0, c:-1}, {r:0, c:1}, {r:1, c:0}].map(v => ({...v, type: MOVES.STEP})) // Gold move
    }
};

// --- Game State ---
let board = [];
let hands = {
    [PLAYERS.SENTE]: {},
    [PLAYERS.GOTE]: {}
};
let currentPlayer = PLAYERS.SENTE;

// Selection State
let selectedSquare = null; // {row, col}
let selectedHandPiece = null; // {type, owner}
let validMoves = []; // Array of {row, col}
let lastMove = null; // {row, col}
let gameOver = false;

// Online/Multiplayer State
window.localPlayerRole = null; // null: local play, 0: Sente, 1: Gote
window.onGameStateChanged = null; // Hook for online sync

// --- Initialize Game ---
function initGame() {
    board = Array(9).fill(null).map(() => Array(9).fill(null));
    Object.values(PIECE_TYPES).forEach(type => {
        if (type !== PIECE_TYPES.KING) {
            hands[PLAYERS.SENTE][type] = 0;
            hands[PLAYERS.GOTE][type] = 0;
        }
    });
    currentPlayer = PLAYERS.SENTE;
    selectedSquare = null;
    selectedHandPiece = null;
    validMoves = [];
    lastMove = null;
    gameOver = false;
    updateStatus();

    setupInitialBoard();
    renderBoard();
    renderHands();
}

function createPiece(type, owner, isPromoted = false) {
    return { type, owner, isPromoted };
}

function updateStatus() {
    if (typeof document === 'undefined') return;
    const statusEl = document.getElementById('game-status');
    if (statusEl) {
        statusEl.textContent = currentPlayer === PLAYERS.SENTE ? '手番: 先手' : '手番: 後手';
    }

    const senteKomadai = document.querySelector('.sente-komadai');
    const goteKomadai = document.querySelector('.gote-komadai');
    if (senteKomadai && goteKomadai) {
        if (currentPlayer === PLAYERS.SENTE) {
            senteKomadai.classList.add('active-turn');
            goteKomadai.classList.remove('active-turn');
        } else {
            goteKomadai.classList.add('active-turn');
            senteKomadai.classList.remove('active-turn');
        }
    }
}

function setupInitialBoard() {
    board[0] = [
        createPiece(PIECE_TYPES.LANCE, PLAYERS.GOTE),
        createPiece(PIECE_TYPES.KNIGHT, PLAYERS.GOTE),
        createPiece(PIECE_TYPES.SILVER, PLAYERS.GOTE),
        createPiece(PIECE_TYPES.GOLD, PLAYERS.GOTE),
        createPiece(PIECE_TYPES.KING, PLAYERS.GOTE),
        createPiece(PIECE_TYPES.GOLD, PLAYERS.GOTE),
        createPiece(PIECE_TYPES.SILVER, PLAYERS.GOTE),
        createPiece(PIECE_TYPES.KNIGHT, PLAYERS.GOTE),
        createPiece(PIECE_TYPES.LANCE, PLAYERS.GOTE)
    ];
    board[1][1] = createPiece(PIECE_TYPES.ROOK, PLAYERS.GOTE);
    board[1][7] = createPiece(PIECE_TYPES.BISHOP, PLAYERS.GOTE);
    for (let i = 0; i < 9; i++) {
        board[2][i] = createPiece(PIECE_TYPES.PAWN, PLAYERS.GOTE);
    }

    for (let i = 0; i < 9; i++) {
        board[6][i] = createPiece(PIECE_TYPES.PAWN, PLAYERS.SENTE);
    }
    board[7][1] = createPiece(PIECE_TYPES.BISHOP, PLAYERS.SENTE);
    board[7][7] = createPiece(PIECE_TYPES.ROOK, PLAYERS.SENTE);
    board[8] = [
        createPiece(PIECE_TYPES.LANCE, PLAYERS.SENTE),
        createPiece(PIECE_TYPES.KNIGHT, PLAYERS.SENTE),
        createPiece(PIECE_TYPES.SILVER, PLAYERS.SENTE),
        createPiece(PIECE_TYPES.GOLD, PLAYERS.SENTE),
        createPiece(PIECE_TYPES.KING, PLAYERS.SENTE),
        createPiece(PIECE_TYPES.GOLD, PLAYERS.SENTE),
        createPiece(PIECE_TYPES.SILVER, PLAYERS.SENTE),
        createPiece(PIECE_TYPES.KNIGHT, PLAYERS.SENTE),
        createPiece(PIECE_TYPES.LANCE, PLAYERS.SENTE)
    ];
}

// --- Move Logic ---
function getDirectionMultiplier(owner) {
    return owner === PLAYERS.SENTE ? 1 : -1;
}

function isValidPos(r, c) {
    return r >= 0 && r < 9 && c >= 0 && c < 9;
}

function calculateValidMovesFromBoard(row, col) {
    const piece = board[row][col];
    if (!piece || piece.owner !== currentPlayer) return [];

    const moves = getPseudoLegalMoves(piece, row, col);
    // Filter out moves that leave our King in check
    return moves.filter(m => !wouldBeInCheck(row, col, m.r, m.c));
}

function getPseudoLegalMoves(piece, row, col) {
    const moves = [];
    const moveDefs = (piece.isPromoted && PIECE_MOVES[piece.type].promoted) ? PIECE_MOVES[piece.type].promoted : PIECE_MOVES[piece.type].unpromoted;
    if (!moveDefs) return moves; // Safety check for pieces with no moves (shouldn't happen with correct PIECE_MOVES)
    
    const dirMult = getDirectionMultiplier(piece.owner);

    moveDefs.forEach(def => {
        let r = row + (def.r * dirMult);
        let c = col + (def.c * dirMult); // Column direction is not flipped, wait: Shogi board symetry implies we just flip row. Actually, left/right is mirrored for Gote if we look strictly from their POV, but let's assume `def.c` is just offset. Sente's left is -1, right is +1. Gote facing us: moving to their right is our left. However, Gold moves forward and diagonally forward. Diagonally forward left (-1, -1) and right (-1, 1). If we just multiply row by -1 for Gote, a forward-right move becomes backward-right... wait.
        const cDirMult = getDirectionMultiplier(piece.owner); 

        if (def.type === MOVES.STEP) {
            let r = row + (def.r * dirMult);
            let c = col + (def.c * cDirMult);
            if (isValidPos(r, c)) {
                const targetPiece = board[r][c];
                if (!targetPiece || targetPiece.owner !== piece.owner) {
                    moves.push({ r, c });
                }
            }
        } else if (def.type === MOVES.LINE) {
            let step = 1;
            while (true) {
                let r = row + (def.r * dirMult * step);
                let c = col + (def.c * cDirMult * step);
                if (!isValidPos(r, c)) break;

                const targetPiece = board[r][c];
                if (!targetPiece) {
                    moves.push({ r, c });
                } else {
                    if (targetPiece.owner !== piece.owner) {
                        moves.push({ r, c }); // Can capture
                    }
                    break; // Blocked
                }
                step++;
            }
        }
    });

    return moves;
}

function calculateValidDrops(type) {
    const moves = [];
    // Can drop anywhere empty, EXCEPT:
    // 1. Nifu (Two pawns in same column)
    // 2. Drop pawn with mate (ignoring for now as per plan)
    // 3. Drop where piece cannot move (Pawn/Lance on last rank, Knight on last 2 ranks)
    
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (board[r][c] === null) {
                // Check restriction rule 3
                if (type === PIECE_TYPES.PAWN || type === PIECE_TYPES.LANCE) {
                    if ((currentPlayer === PLAYERS.SENTE && r === 0) || (currentPlayer === PLAYERS.GOTE && r === 8)) continue;
                }
                if (type === PIECE_TYPES.KNIGHT) {
                    if ((currentPlayer === PLAYERS.SENTE && r <= 1) || (currentPlayer === PLAYERS.GOTE && r >= 7)) continue;
                }
                // Check Nifu
                if (type === PIECE_TYPES.PAWN) {
                    let hasPawn = false;
                    for (let checkR = 0; checkR < 9; checkR++) {
                        const p = board[checkR][c];
                        if (p && p.type === PIECE_TYPES.PAWN && !p.isPromoted && p.owner === currentPlayer) {
                            hasPawn = true;
                            break;
                        }
                    }
                    if (hasPawn) continue;
                }
                moves.push({ r, c });
            }
        }
    }
    return moves.filter(m => !wouldBeInCheck(-1, -1, m.r, m.c, type));
}

function isKingInCheck(player) {
    let kingR = -1;
    let kingC = -1;

    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const p = board[r][c];
            if (p && p.type === PIECE_TYPES.KING && p.owner === player) {
                kingR = r;
                kingC = c;
                break;
            }
        }
        if (kingR !== -1) break;
    }

    if (kingR === -1) return false;

    const opponent = player === PLAYERS.SENTE ? PLAYERS.GOTE : PLAYERS.SENTE;

    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const p = board[r][c];
            if (p && p.owner === opponent) {
                try {
                    const moves = getPseudoLegalMoves(p, r, c);
                    for (let m of moves) {
                        if (m.r === kingR && m.c === kingC) {
                            return true;
                        }
                    }
                } catch (e) {
                    console.error("Error calculating pseudo legal moves at", r, c, p, e);
                }
            }
        }
    }
    return false;
}

function wouldBeInCheck(sourceR, sourceC, targetR, targetC, dropPieceType = null) {
    const targetPiece = board[targetR][targetC];
    let sourcePiece = null;

    if (dropPieceType) {
        board[targetR][targetC] = createPiece(dropPieceType, currentPlayer, false);
    } else {
        sourcePiece = board[sourceR][sourceC];
        board[targetR][targetC] = sourcePiece;
        board[sourceR][sourceC] = null;
    }

    const inCheck = isKingInCheck(currentPlayer);

    if (dropPieceType) {
        board[targetR][targetC] = targetPiece;
    } else {
        board[sourceR][sourceC] = sourcePiece;
        board[targetR][targetC] = targetPiece;
    }

    return inCheck;
}

// --- Interactions ---
function handleSquareClick(r, c) {
    if (gameOver) return;

    // Online restriction: Can only click if it's our turn
    if (window.localPlayerRole !== null && currentPlayer !== window.localPlayerRole) {
        return;
    }

    // If a piece is selected and click is valid destination
    if (validMoves.some(m => m.r === r && m.c === c)) {
        executeMove(r, c);
        return;
    }

    // Select piece on board
    const piece = board[r][c];
    if (piece && piece.owner === currentPlayer) {
        selectedHandPiece = null;
        if (selectedSquare && selectedSquare.r === r && selectedSquare.c === c) {
            // Deselect
            selectedSquare = null;
            validMoves = [];
        } else {
            selectedSquare = { r, c };
            validMoves = calculateValidMovesFromBoard(r, c);
        }
    } else {
        selectedSquare = null;
        selectedHandPiece = null;
        validMoves = [];
    }
    
    renderBoard();
    renderHands();
}

function handleHandClick(type, owner) {
    if (gameOver) return;
    if (owner !== currentPlayer || hands[owner][type] === 0) return;

    // Online restriction
    if (window.localPlayerRole !== null && currentPlayer !== window.localPlayerRole) {
        return;
    }

    selectedSquare = null;
    if (selectedHandPiece && selectedHandPiece.type === type) {
        // Deselect
        selectedHandPiece = null;
        validMoves = [];
    } else {
        selectedHandPiece = { type, owner };
        validMoves = calculateValidDrops(type);
    }
    
    renderBoard();
    renderHands();
}

function executeMove(targetR, targetC) {
    // Handle Drop
    if (selectedHandPiece) {
        hands[currentPlayer][selectedHandPiece.type]--;
        board[targetR][targetC] = createPiece(selectedHandPiece.type, currentPlayer, false);
        finishTurn(targetR, targetC);
        return;
    }

    // Handle Board Move
    if (selectedSquare) {
        const piece = board[selectedSquare.r][selectedSquare.c];
        const targetPiece = board[targetR][targetC];

        // Capture
        if (targetPiece) {
            hands[currentPlayer][targetPiece.type]++;
            // If we capture King, game ends
            if (targetPiece.type === PIECE_TYPES.KING) {
                gameOver = true;
                board[targetR][targetC] = piece;
                board[selectedSquare.r][selectedSquare.c] = null;
                alert((currentPlayer === PLAYERS.SENTE ? "先手" : "後手") + "の勝ち！");
                renderBoard();
                return;
            }
        }

        board[targetR][targetC] = piece;
        board[selectedSquare.r][selectedSquare.c] = null;

        // Promotion check
        if (canPromote(piece, selectedSquare.r, targetR)) {
            if (isForcedPromotion(piece, targetR)) {
                piece.isPromoted = true;
                finishTurn(targetR, targetC);
            } else {
                showPromotionDialog(piece, targetR, targetC);
            }
        } else {
            finishTurn(targetR, targetC);
        }
    }
}

function canPromote(piece, sourceR, targetR) {
    if (piece.isPromoted || piece.type === PIECE_TYPES.KING || piece.type === PIECE_TYPES.GOLD) return false;
    if (piece.owner === PLAYERS.SENTE) {
        return sourceR <= 2 || targetR <= 2;
    } else {
        return sourceR >= 6 || targetR >= 6;
    }
}

function isForcedPromotion(piece, targetR) {
    if (piece.owner === PLAYERS.SENTE) {
        if ((piece.type === PIECE_TYPES.PAWN || piece.type === PIECE_TYPES.LANCE) && targetR === 0) return true;
        if (piece.type === PIECE_TYPES.KNIGHT && targetR <= 1) return true;
    } else {
        if ((piece.type === PIECE_TYPES.PAWN || piece.type === PIECE_TYPES.LANCE) && targetR === 8) return true;
        if (piece.type === PIECE_TYPES.KNIGHT && targetR >= 7) return true;
    }
    return false;
}

let pendingPromotion = null;

function showPromotionDialog(piece, r, c) {
    pendingPromotion = { piece, r, c };
    const dialog = document.getElementById('promotion-dialog');
    dialog.style.display = 'flex';
}

function initDialog() {
    const dialog = document.getElementById('promotion-dialog');
    const btnPromote = document.getElementById('btn-promote');
    const btnNotPromote = document.getElementById('btn-not-promote');

    btnPromote.addEventListener('click', () => {
        if (pendingPromotion) {
            pendingPromotion.piece.isPromoted = true;
            finishTurn(pendingPromotion.r, pendingPromotion.c);
            pendingPromotion = null;
        }
        dialog.style.display = 'none';
    });

    btnNotPromote.addEventListener('click', () => {
        if (pendingPromotion) {
            finishTurn(pendingPromotion.r, pendingPromotion.c);
            pendingPromotion = null;
        }
        dialog.style.display = 'none';
    });
}

function finishTurn(targetR, targetC) {
    selectedSquare = null;
    selectedHandPiece = null;
    validMoves = [];
    lastMove = { r: targetR, c: targetC };

    currentPlayer = currentPlayer === PLAYERS.SENTE ? PLAYERS.GOTE : PLAYERS.SENTE;
    
    // Checkmate check
    if (isCheckmate(currentPlayer)) {
        gameOver = true;
        updateStatus();
        renderBoard();
        renderHands();
        setTimeout(() => alert((currentPlayer === PLAYERS.SENTE ? "後手" : "先手") + "の勝ち！（詰み）"), 100);
        return;
    } // Also check for Uchi-Fuzume (Drop Pawn Mate) which we currently didn't fully prevent but could later

    updateStatus();
    renderBoard();
    renderHands();

    // Notify online sync if active
    if (window.onGameStateChanged) {
        window.onGameStateChanged(getGameState());
    }
}

function getGameState() {
    return {
        board,
        hands,
        currentPlayer: (currentPlayer === PLAYERS.SENTE ? 0 : 1),
        lastMove,
        gameOver
    };
}

function loadGameState(state) {
    if (!state) return;
    
    // Firebase removes null values in arrays, so we must reconstruct the 9x9 board
    if (state.board && Array.isArray(state.board)) {
        board = Array(9).fill(null).map((_, r) => {
            const row = state.board[r] || [];
            return Array(9).fill(null).map((_, c) => row[c] !== undefined ? row[c] : null);
        });
    } else {
        board = Array(9).fill(null).map(() => Array(9).fill(null));
    }

    hands = state.hands || { [PLAYERS.SENTE]: {}, [PLAYERS.GOTE]: {} };
    currentPlayer = state.currentPlayer;
    lastMove = state.lastMove || null;
    gameOver = !!state.gameOver;
    
    updateStatus();
    renderBoard();
    renderHands();
}

// Expose functions to window for online.js
window.initGame = initGame;
window.getGameState = getGameState;
window.loadGameState = loadGameState;
window.setLocalPlayerRole = (role) => { window.localPlayerRole = role; };

function isCheckmate(player) {
    if (!isKingInCheck(player)) return false;

    // Try all possible board moves
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const p = board[r][c];
            if (p && p.owner === player) {
                // temporarily switch currentPlayer for calculateValidMovesFromBoard logic if we extracted it,
                // but since getPseudoLegalMoves doesn't depend on currentPlayer directly (except indirectly if we used it), we can check:
                const pMoves = getPseudoLegalMoves(p, r, c);
                for (let move of pMoves) {
                    if (!wouldBeInCheck(r, c, move.r, move.c)) return false;
                }
            }
        }
    }

    // Try all drops
    for (let type in hands[player]) {
        if (hands[player][type] > 0) {
            // Need to mock currentPlayer for calculateValidDrops inner logic or rewrite it slightly:
            // Since wouldBeInCheck uses currentPlayer, we must ensure it behaves correctly.
            // When finishTurn is called, currentPlayer is already flipped to the defending player!
            // So we can just use a slightly modified drop check
            const drops = getPseudoLegalDrops(type, player);
            for (let drop of drops) {
                if (!wouldBeInCheck(-1, -1, drop.r, drop.c, type)) return false;
            }
        }
    }

    return true;
}

function getPseudoLegalDrops(type, player) {
    const moves = [];
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (board[r][c] === null) {
                if (type === PIECE_TYPES.PAWN || type === PIECE_TYPES.LANCE) {
                    if ((player === PLAYERS.SENTE && r === 0) || (player === PLAYERS.GOTE && r === 8)) continue;
                }
                if (type === PIECE_TYPES.KNIGHT) {
                    if ((player === PLAYERS.SENTE && r <= 1) || (player === PLAYERS.GOTE && r >= 7)) continue;
                }
                if (type === PIECE_TYPES.PAWN) {
                    let hasPawn = false;
                    for (let checkR = 0; checkR < 9; checkR++) {
                        const p = board[checkR][c];
                        if (p && p.type === PIECE_TYPES.PAWN && !p.isPromoted && p.owner === player) {
                            hasPawn = true;
                            break;
                        }
                    }
                    if (hasPawn) continue;
                }
                moves.push({ r, c });
            }
        }
    }
    return moves;
}

// --- Rendering ---
function renderBoard() {
    const boardEl = document.getElementById('shogi-board');
    boardEl.innerHTML = '';

    for (let row = 0; row < 9; row++) {
        for (let col = 0; col < 9; col++) {
            const square = document.createElement('div');
            square.className = 'square';
            
            if (selectedSquare && selectedSquare.r === row && selectedSquare.c === col) {
                square.classList.add('selected');
            }
            if (validMoves.some(m => m.r === row && m.c === col)) {
                square.classList.add('valid-move');
            }
            if (lastMove && lastMove.r === row && lastMove.c === col) {
                square.classList.add('last-move');
            }

            square.addEventListener('click', () => handleSquareClick(row, col));

            const piece = board[row][col];
            if (piece) {
                const pieceEl = document.createElement('div');
                pieceEl.className = `piece ${piece.owner === PLAYERS.GOTE ? 'gote' : 'sente'} ${piece.isPromoted ? 'promoted' : ''}`;
                
                let label = '';
                if (piece.type === PIECE_TYPES.KING) {
                    label = piece.owner === PLAYERS.SENTE ? PIECE_LABELS[PIECE_TYPES.KING].s_label : PIECE_LABELS[PIECE_TYPES.KING].g_label;
                    if (isKingInCheck(piece.owner)) {
                        square.classList.add('in-check');
                    }
                } else {
                    label = piece.isPromoted ? PIECE_LABELS[piece.type].promoted : PIECE_LABELS[piece.type].unpromoted;
                }
                pieceEl.textContent = label;
                square.appendChild(pieceEl);
            }

            boardEl.appendChild(square);
        }
    }
}

function renderHands() {
    const senteHandEl = document.getElementById('sente-hand');
    const goteHandEl = document.getElementById('gote-hand');
    senteHandEl.innerHTML = '';
    goteHandEl.innerHTML = '';

    // Clear highlights from styling if needed

    const renderPlayerHand = (player, containerEl) => {
        Object.entries(hands[player]).forEach(([type, count]) => {
            if (count > 0) {
                const item = document.createElement('div');
                item.className = 'hand-piece-item';
                if (selectedHandPiece && selectedHandPiece.owner === player && selectedHandPiece.type === type) {
                    // Add some highlight to selected hand piece
                    item.style.backgroundColor = 'var(--highlight-selected)';
                    item.style.borderRadius = '5px';
                }

                item.addEventListener('click', () => handleHandClick(type, player));

                const pieceEl = document.createElement('div');
                pieceEl.className = `piece`; // Hands are always displayed normally (unrotated)
                pieceEl.textContent = PIECE_LABELS[type].unpromoted;
                item.appendChild(pieceEl);

                if (count > 1) {
                    const countEl = document.createElement('div');
                    countEl.className = 'piece-count';
                    countEl.textContent = count;
                    item.appendChild(countEl);
                }

                containerEl.appendChild(item);
            }
        });
    };

    renderPlayerHand(PLAYERS.SENTE, senteHandEl);
    renderPlayerHand(PLAYERS.GOTE, goteHandEl);
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        initDialog();
        initGame();
    });
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        PLAYERS, PIECE_TYPES, PIECE_LABELS,
        get board() { return board; },
        get hands() { return hands; },
        get currentPlayer() { return currentPlayer; },
        get gameOver() { return gameOver; },
        initGame, createPiece, setupInitialBoard, initDialog,
        isKingInCheck, wouldBeInCheck, isCheckmate, getPseudoLegalMoves,
        calculateValidMovesFromBoard, calculateValidDrops, executeMove, handleHandClick,
        setBoard: (r, c, val) => board[r][c] = val,
        setCurrentPlayer: (player) => currentPlayer = player,
        setSelectedSquare: (sq) => { selectedSquare = sq; },
        setSelectedHandPiece: (hp) => { selectedHandPiece = hp; },
        setValidMoves: (vm) => { validMoves = vm; },
        setLocalPlayerRole: (role) => { localPlayerRole = role; },
        getGameState,
        loadGameState
    };
}
