import { describe, expect, it } from 'vitest';
import { JoinFailedError, joinParty, toJoinFailure } from './connection.ts';

describe('toJoinFailure', () => {
  it('passes our own server rule errors through', () => {
    for (const reason of ['ROOM_FULL', 'GAME_STARTED', 'EMPTY', 'TOO_LONG', 'INVALID_CODE', 'ROOM_NOT_FOUND']) {
      expect(toJoinFailure({ code: 409, message: reason })).toBe(reason);
    }
  });

  it('turns the Colyseus "unknown room" error (522) into ROOM_NOT_FOUND', () => {
    expect(toJoinFailure({ code: 522, message: 'room "ZZZZ" not found' })).toBe('ROOM_NOT_FOUND');
  });

  it('treats anything else as "server unreachable"', () => {
    expect(toJoinFailure(new TypeError('Failed to fetch'))).toBe('SERVER_UNREACHABLE');
    expect(toJoinFailure({ code: 500, message: 'boom' })).toBe('SERVER_UNREACHABLE');
    expect(toJoinFailure(null)).toBe('SERVER_UNREACHABLE');
    expect(toJoinFailure('weird')).toBe('SERVER_UNREACHABLE');
  });
});

describe('joinParty checks before using the network', () => {
  async function reasonOf(promise: Promise<unknown>) {
    try {
      await promise;
    } catch (error) {
      expect(error).toBeInstanceOf(JoinFailedError);
      return (error as JoinFailedError).reason;
    }
    throw new Error('expected joinParty to fail');
  }

  it('rejects a bad code', async () => {
    expect(await reasonOf(joinParty('AB', 'Sara', 'unused.invalid'))).toBe('INVALID_CODE');
    expect(await reasonOf(joinParty('ABO1', 'Sara', 'unused.invalid'))).toBe('INVALID_CODE');
  });

  it('rejects an empty or too-long name', async () => {
    expect(await reasonOf(joinParty('ABCD', '   ', 'unused.invalid'))).toBe('EMPTY');
    expect(await reasonOf(joinParty('ABCD', 'A'.repeat(17), 'unused.invalid'))).toBe('TOO_LONG');
  });
});
