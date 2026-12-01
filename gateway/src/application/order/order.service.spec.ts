import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import { countPendingOrders } from './order.service';

test('badge count includes pending and new orders only', () => {
  assert.equal(countPendingOrders([
    { status: 'pending' },
    { status: 'NEW' },
    { status: 'processing' },
    { status: 'cancelled' },
  ]), 2);
  assert.equal(countPendingOrders([]), 0);
});
