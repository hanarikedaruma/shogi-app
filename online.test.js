import { jest, describe, test, expect, beforeEach } from '@jest/globals';

// For ESM mocking, we need to use unstable_mockModule before importing the module
jest.unstable_mockModule('./__mocks__/firebase-mock.js', () => ({
    initializeApp: jest.fn(() => ({})),
    getDatabase: jest.fn(() => ({})),
    ref: jest.fn((db, path) => ({ db, path })),
    set: jest.fn(() => Promise.resolve()),
    update: jest.fn(() => Promise.resolve()),
    get: jest.fn(() => Promise.resolve({ exists: () => false, val: () => null })),
    onValue: jest.fn((ref, callback) => {
        return () => {}; // unsubscribe
    }),
    runTransaction: jest.fn()
}));

// Now import the mock and the online module
const firebaseMock = await import('./__mocks__/firebase-mock.js');
const online = await import('./public/online.js');

// Mock script.js functions
const mockGame = {
    initGame: jest.fn(),
    getGameState: jest.fn(() => ({ board: [], hands: {}, currentPlayer: 0 })),
    loadGameState: jest.fn(),
    setLocalPlayerRole: jest.fn()
};

global.window = global.window || {};
Object.assign(global.window, mockGame);
global.alert = jest.fn();
Object.defineProperty(global, 'localStorage', {
    value: {
        getItem: jest.fn(),
        setItem: jest.fn()
    },
    configurable: true
});

// Add DOM elements for tests
document.body.innerHTML = `
    <div id="loading-overlay" class="hidden"></div>
    <div id="loading-text"></div>
    <div id="room-status"></div>
    <input id="input-room-id" />
    <button id="btn-create-room"></button>
    <button id="btn-join-room"></button>
`;

describe('Online Multiplayer Logic', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        window.__TEST__ = true;
        localStorage.getItem.mockReturnValue('MOCK_PLAYER_ID');
    });

    test('getPlayerId returns stored ID or generates new one', () => {
        localStorage.getItem.mockReturnValueOnce(null);
        const id = online.getPlayerId();
        expect(id).toBeTruthy();
        expect(localStorage.setItem).toHaveBeenCalled();
        
        localStorage.getItem.mockReturnValueOnce('EXISTING_ID');
        const id2 = online.getPlayerId();
        expect(id2).toBe('EXISTING_ID');
    });

    test('createRoom initializes game and writes to Firebase with UUID', async () => {
        firebaseMock.get.mockResolvedValueOnce({ exists: () => false }); // Room doesn't exist initially
        
        await online.createRoom();

        expect(mockGame.initGame).toHaveBeenCalled();
        expect(mockGame.setLocalPlayerRole).toHaveBeenCalledWith(0); // Sente
        expect(firebaseMock.set).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                players: expect.objectContaining({ sente: 'MOCK_PLAYER_ID' })
            })
        );
    });

    test('joinRoom uses transaction and handles success', async () => {
        const roomId = 'TEST';
        
        // Mock room existence check
        firebaseMock.get.mockResolvedValueOnce({
            exists: () => true,
            val: () => ({ status: 'waiting', players: { sente: 'OTHER_ID', gote: null } })
        });

        // Mock successful transaction
        const mockSnapshot = {
            exists: () => true,
            val: () => ({
                players: { sente: 'OTHER_ID', gote: 'MOCK_PLAYER_ID' },
                state: { board: [], hands: {}, currentPlayer: 0 }
            })
        };
        firebaseMock.runTransaction.mockResolvedValueOnce({
            committed: true,
            snapshot: mockSnapshot
        });

        await online.joinRoom(roomId);

        expect(firebaseMock.runTransaction).toHaveBeenCalled();
        expect(mockGame.setLocalPlayerRole).toHaveBeenCalledWith(1); // Gote
        expect(document.body.classList.contains('is-gote-view')).toBe(true);
    });

    test('listenToRoom handles room updates and state changes', () => {
        const roomId = 'SYNC_TEST';
        let triggerCallback;
        
        firebaseMock.onValue.mockImplementation((ref, cb) => {
            triggerCallback = cb;
            return () => {};
        });

        online.listenToRoom(roomId);

        // Simulate remote move (Sente moved, now it's Gote turn)
        const newState = { board: [['piece']], currentPlayer: 1, gameOver: false };
        mockGame.getGameState.mockReturnValue({ board: [], currentPlayer: 0 });
        
        if (triggerCallback) {
            triggerCallback({
                val: () => ({
                    state: newState,
                    players: { sente: 'MOCK_PLAYER_ID', gote: 'GOTE_ID' },
                    status: 'playing'
                })
            });
            expect(mockGame.loadGameState).toHaveBeenCalledWith(newState);
        }
    });
});
