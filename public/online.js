import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.1/firebase-app.js";
import { getDatabase, ref, set, onValue, update, get, runTransaction } from "https://www.gstatic.com/firebasejs/9.22.1/firebase-database.js";

// --- Firebase Configuration ---
const firebaseConfig = {
    apiKey: "AIzaSyDTj_7Qtg_vwIVh9I80NfJir-vaDt3_3NE",
    authDomain: "shogionline-59b74.firebaseapp.com",
    projectId: "shogionline-59b74",
    storageBucket: "shogionline-59b74.firebasestorage.app",
    messagingSenderId: "182662678226",
    appId: "1:182662678226:web:d110eb1a62b928617ecf0b",
    measurementId: "G-FZ060LGXRE"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// --- State and UI Helpers ---
let currentRoomId = null;

function showLoading(text) {
    const overlay = document.getElementById('loading-overlay');
    const loadingText = document.getElementById('loading-text');
    if (overlay) overlay.classList.remove('hidden');
    if (loadingText) loadingText.textContent = text || '読み込み中...';
}

function hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) overlay.classList.add('hidden');
}

// Player Session Management
export function getPlayerId() {
    let playerId = localStorage.getItem('shogi_player_id');
    if (!playerId) {
        playerId = Math.random().toString(36).substring(2, 12).toUpperCase();
        localStorage.setItem('shogi_player_id', playerId);
    }
    return playerId;
}

export function generateRoomId() {
    return Math.random().toString(36).substring(2, 6).toUpperCase();
}

async function getGame() {
    return window;
}

// --- Create Room ---
export async function createRoom() {
    console.log("createRoom called");
    showLoading("部屋を作成中...");
    
    const myId = getPlayerId();
    const game = await getGame();
    
    if (!game.initGame) {
        hideLoading();
        alert("ゲームの初期化に失敗しました。再読み込みしてください。");
        return;
    }

    try {
        let roomId;
        let roomRef;
        let exists = true;
        let retries = 0;

        // Ensure unique Room ID
        while (exists && retries < 5) {
            roomId = generateRoomId();
            roomRef = ref(db, 'rooms/' + roomId);
            const snapshot = await get(roomRef);
            exists = snapshot.exists();
            retries++;
        }

        if (exists) {
            throw new Error("部屋IDの生成に失敗しました。もう一度お試しください。");
        }

        console.log("Creating room:", roomId);
        game.initGame();
        game.setLocalPlayerRole(0); // Sente
        
        const initialState = game.getGameState();
        await set(roomRef, {
            state: initialState,
            status: 'waiting',
            players: {
                sente: myId,
                gote: null
            },
            createdAt: Date.now()
        });

        currentRoomId = roomId;
        const roomStatus = document.getElementById('room-status');
        const roomIdInput = document.getElementById('input-room-id');
        if (roomStatus) roomStatus.textContent = `部屋ID: ${roomId} (待機中...)`;
        if (roomIdInput) roomIdInput.value = roomId;

        listenToRoom(roomId);
        hideLoading();
    } catch (error) {
        console.error("Failed to create room:", error);
        hideLoading();
        alert("部屋の作成に失敗しました: " + error.message);
    }
}

// --- Join Room ---
export async function joinRoom(roomId) {
    console.log("joinRoom called with ID:", roomId);
    if (!roomId) {
        alert("部屋IDを入力してください。");
        return;
    }

    showLoading("部屋に接続中...");
    const myId = getPlayerId();
    const roomRef = ref(db, 'rooms/' + roomId);
    const game = await getGame();

    try {
        console.log("Fetching room snapshot for:", roomId);
        const snapshot = await get(roomRef);
        if (!snapshot.exists()) {
            console.warn("Room not found:", roomId);
            hideLoading();
            alert(`部屋が見つかりませんでした (ID: ${roomId})。IDが正しいか確認してください。`);
            return;
        }

        const initialData = snapshot.val();
        console.log("Initial check - Status:", initialData.status, "Players:", initialData.players);

        let errorCause = null;
        let isReconnection = false;

        const result = await runTransaction(roomRef, (currentData) => {
            if (currentData === null) {
                // This shouldn't happen if we checked with get(), but handle it
                return currentData; 
            }

            if (!currentData.players) {
                currentData.players = { sente: null, gote: null };
            }

            // 1. Reconnection Case (Already assigned)
            if (currentData.players.sente === myId || currentData.players.gote === myId) {
                isReconnection = true;
                return currentData; 
            }

            // 2. Joining Case (Empty slot and waiting)
            if (currentData.status === 'waiting') {
                if (!currentData.players.gote) {
                    currentData.players.gote = myId;
                    currentData.status = 'playing';
                    return currentData;
                } else {
                    errorCause = "GOTE_FILLED";
                    return; // Abort
                }
            } else {
                errorCause = "NOT_WAITING";
                return; // Abort
            }
        });

        if (!result.committed && !isReconnection) {
            hideLoading();
            const finalData = result.snapshot.val();
            console.warn("Join transaction aborted. Cause:", errorCause, "Final Data:", finalData);
            
            if (errorCause === "GOTE_FILLED" || (finalData && finalData.players && finalData.players.gote)) {
                alert("この部屋はすでに満員です。");
            } else if (errorCause === "NOT_WAITING" || (finalData && finalData.status !== 'waiting')) {
                alert("この部屋はすでに対局中か、受付を終了しています。");
            } else {
                alert("部屋への参加に失敗しました。もう一度お試しください。");
            }
            return;
        }

        const data = result.snapshot.val();
        if (!data) {
            throw new Error("Failed to retrieve room data after join.");
        }
        currentRoomId = roomId;

        console.log("Join successful! Role determination...");
        // Determine role and view
        if (data.players.sente === myId) {
            console.log("Logged in as SENTE");
            game.setLocalPlayerRole(0);
            document.body.classList.remove('is-gote-view');
        } else {
            console.log("Logged in as GOTE");
            game.setLocalPlayerRole(1);
            document.body.classList.add('is-gote-view');
        }

        game.loadGameState(data.state);
        
        const roomStatus = document.getElementById('room-status');
        if (roomStatus) {
            const roleText = data.players.sente === myId ? "先手" : "後手";
            roomStatus.textContent = `入室中: ${roomId} (${roleText})`;
        }

        listenToRoom(roomId);
        hideLoading();
    } catch (error) {
        console.error("Critical error in joinRoom:", error);
        hideLoading();
        alert("接続エラーが発生しました。通信環境を確認してください。");
    }
}

// --- Listen for Moves ---
export function listenToRoom(roomId) {
    const roomRef = ref(db, 'rooms/' + roomId);
    const game = window;

    // Listen to the whole room to track status and state
    onValue(roomRef, (snapshot) => {
        const data = snapshot.val();
        if (!data) return;

        const newState = data.state;
        if (newState) {
            const currentState = game.getGameState();
            // Deep check to avoid unnecessary re-renders
            if (JSON.stringify(currentState.board) !== JSON.stringify(newState.board) ||
                currentState.currentPlayer !== newState.currentPlayer ||
                currentState.gameOver !== newState.gameOver) {
                
                game.loadGameState(newState);

                const roomStatus = document.getElementById('room-status');
                if (roomStatus) {
                    if (newState.gameOver) {
                        roomStatus.textContent = "対局終了";
                    } else {
                        const myId = getPlayerId();
                        const roleText = data.players.sente === myId ? "先手" : "後手";
                        const turnText = newState.currentPlayer === 0 ? "先手" : "後手";
                        roomStatus.textContent = `入室中: ${currentRoomId} (${roleText}) - 手番: ${turnText}`;
                        
                        // If we were waiting and someone joined
                        if (data.status === 'playing' && data.players.gote && roleText === "先手" && currentState.status === 'waiting') {
                            console.log("Gote joined, game starts!");
                        }
                    }
                }
            }
        }
    });

    game.onGameStateChanged = (state) => {
        if (currentRoomId) {
            update(ref(db, 'rooms/' + currentRoomId), { state })
                .catch(err => console.error("Firebase update failed:", err));
        }
    };
}

// --- Event Listeners ---
if (typeof document !== 'undefined' && !window.__TEST__) {
    document.addEventListener('DOMContentLoaded', () => {
        const createBtn = document.getElementById('btn-create-room');
        const joinBtn = document.getElementById('btn-join-room');
        const roomIdInput = document.getElementById('input-room-id');

        if (createBtn) createBtn.addEventListener('click', createRoom);
        if (joinBtn) {
            joinBtn.addEventListener('click', () => {
                const roomId = roomIdInput.value.trim().toUpperCase();
                joinRoom(roomId);
            });
        }
    });
}
