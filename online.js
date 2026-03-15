import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.1/firebase-app.js";
import { getDatabase, ref, set, onValue, update } from "https://www.gstatic.com/firebasejs/9.22.1/firebase-database.js";

// --- Firebase Configuration ---
// ここをご自身のFirebaseプロジェクトの設定に書き換えてください。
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

// --- State and UI ---
let currentRoomId = null;

const createBtn = document.getElementById('btn-create-room');
const joinBtn = document.getElementById('btn-join-room');
const roomIdInput = document.getElementById('input-room-id');
const roomStatus = document.getElementById('room-status');

// Helper to generate a random Room ID
function generateRoomId() {
    return Math.random().toString(36).substring(2, 6).toUpperCase();
}

// Ensure the game module is loaded
async function getGame() {
    // In browser environment, script.js might be attached to window or exported via module
    // If we used `module.exports` in script.js, we might need a workaround for pure ESM.
    // However, since we added exports to `module.exports`, and it's included via <script>,
    // let's assume the functions are globally available or we can import them.
    // Since script.js is NOT a module in HTML, it's global.
    return window;
}

// --- Create Room ---
createBtn.addEventListener('click', async () => {
    const roomId = generateRoomId();
    currentRoomId = roomId;

    const game = await getGame();
    if (!game.initGame) {
        alert("ゲームの初期化に失敗しました。");
        return;
    }

    game.initGame();
    game.setLocalPlayerRole(0); // Sente

    const roomRef = ref(db, 'rooms/' + roomId);
    const initialState = game.getGameState();

    await set(roomRef, {
        state: initialState,
        status: 'waiting',
        players: {
            sente: true
        }
    });

    roomStatus.textContent = `部屋を作成しました。ID: ${roomId} (待機中...)`;
    roomIdInput.value = roomId;

    listenToRoom(roomId);
});

// --- Join Room ---
joinBtn.addEventListener('click', async () => {
    const roomId = roomIdInput.value.trim().toUpperCase();
    if (!roomId) {
        alert("部屋IDを入力してください。");
        return;
    }

    const roomRef = ref(db, 'rooms/' + roomId);
    const game = await getGame();

    onValue(roomRef, (snapshot) => {
        const data = snapshot.val();
        if (!data) {
            alert("部屋が見つかりませんでした。");
            return;
        }

        currentRoomId = roomId;
        document.body.classList.add('is-gote-view');
        game.setLocalPlayerRole(1); // Gote
        game.loadGameState(data.state);

        roomStatus.textContent = `部屋 ${roomId} に参加しました（後手）`;

        // Mark room as playing
        update(roomRef, {
            'players/gote': true,
            'status': 'playing'
        });

        listenToRoom(roomId);
    }, { onlyOnce: true });
});

// --- Listen for Moves ---
function listenToRoom(roomId) {
    const roomRef = ref(db, 'rooms/' + roomId + '/state');
    const game = window; // Since script.js is global

    onValue(roomRef, (snapshot) => {
        const newState = snapshot.val();
        if (newState) {
            // Only update if current state is different to avoid loops
            const currentState = game.getGameState();
            if (JSON.stringify(currentState.board) !== JSON.stringify(newState.board) ||
                currentState.currentPlayer !== newState.currentPlayer) {
                game.loadGameState(newState);

                if (newState.gameOver) {
                    roomStatus.textContent = "対局終了";
                } else {
                    const turnText = newState.currentPlayer === 0 ? "先手" : "後手";
                    roomStatus.textContent = `入室中: ${currentRoomId} (手番: ${turnText})`;
                }
            }
        }
    });

    // Hook game changes to push to Firebase
    game.onGameStateChanged = (state) => {
        if (currentRoomId) {
            set(ref(db, 'rooms/' + currentRoomId + '/state'), state);
        }
    };
}
