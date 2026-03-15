
import { jest } from '@jest/globals';

export const initializeApp = jest.fn(() => ({}));
export const getDatabase = jest.fn(() => ({}));
export const ref = jest.fn((db, path) => ({ db, path }));
export const set = jest.fn(() => Promise.resolve());
export const update = jest.fn(() => Promise.resolve());
export const get = jest.fn();
export const onValue = jest.fn((ref, callback) => {
    return () => {}; // unsubscribe
});
export const runTransaction = jest.fn();
