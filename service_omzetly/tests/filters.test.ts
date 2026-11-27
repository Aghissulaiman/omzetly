import { describe, expect, it } from 'vitest';
import { pickFilters } from '../src/common/filters';

describe('pickFilters', () => {
  it('keeps only declared keys and drops pagination noise', () => {
    expect(
      pickFilters(
        { branch_id: 'branch-1', status: 'completed', page: 2, limit: 20, sort: 'created_at' },
        ['branch_id', 'status'],
      ),
    ).toEqual({ branch_id: 'branch-1', status: 'completed' });
  });

  it('omits undefined keys instead of emitting SQL-safe nulls', () => {
    expect(pickFilters({ status: undefined, channel: 'online' }, ['status', 'channel'])).toEqual({
      channel: 'online',
    });
  });
});
