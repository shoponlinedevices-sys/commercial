import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { JwtAuthGuard } from '../../domain/identity/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../domain/identity/optional-jwt-auth.guard';
import { ChatAdminGuard } from './chat-admin.guard';
import { ChatController } from './chat.controller';

test('optional JWT guard allows website chat requests without an Authorization header', () => {
  const guard = new OptionalJwtAuthGuard();
  const context = {
    switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
  } as ExecutionContext;

  assert.equal(guard.canActivate(context), true);
});

test('administrator inbox endpoints require a JWT and an administrator role', () => {
  for (const method of ['listConversations', 'listAdminMessages', 'markAdminConversationRead', 'sendAdminMessage', 'getAdminTyping', 'setAdminTyping']) {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      ChatController.prototype[method as keyof ChatController],
    ) as unknown[];
    assert.ok(guards.includes(JwtAuthGuard));
    assert.ok(guards.includes(ChatAdminGuard));
  }
});

test('website chat endpoints allow guests and optionally authenticate customers', () => {
  for (const method of ['getOrCreateCurrent', 'currentMessages', 'sendCurrentMessage', 'currentTyping', 'setCurrentTyping']) {
    const handler = ChatController.prototype[method as keyof ChatController];
    const guards = Reflect.getMetadata(GUARDS_METADATA, handler) as unknown[];
    assert.ok(guards.includes(OptionalJwtAuthGuard));
    assert.equal(Reflect.getMetadata('isPublic', handler), true);
  }
});

test('chat inbox guard rejects users and inactive accounts', async () => {
  const guard = new ChatAdminGuard();
  const request = (user: { id?: number | string; role?: string; status?: number }) => ({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as ExecutionContext;

  assert.equal(guard.canActivate(request({ id: 1, role: 'admin', status: 1 })), true);
  assert.throws(() => guard.canActivate(request({ id: 2, role: 'user', status: 1 })), /Administrator access is required/);
  assert.throws(() => guard.canActivate(request({ id: 3, role: 'admin', status: 0 })), /Account is not active/);
});
