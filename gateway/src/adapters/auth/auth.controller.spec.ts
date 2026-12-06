import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { throwError } from 'rxjs';
import { AuthController } from './auth.controller';

function createController(error: unknown, failingMethod: 'login' | 'register'): AuthController {
  const service = {
    login: () => failingMethod === 'login' ? throwError(() => error) : undefined,
    register: () => failingMethod === 'register' ? throwError(() => error) : undefined,
  };
  const client = { getService: () => service };
  const controller = new AuthController({} as never, client as never);
  controller.onModuleInit();
  return controller;
}

test('invalid login credentials return the user-facing authentication message', async () => {
  const controller = createController({ code: 2, details: 'AUTH_INVALID_CREDENTIALS' }, 'login');

  await assert.rejects(
    controller.login({ username: 'user', password: 'wrong' }),
    (error: unknown) =>
      error instanceof UnauthorizedException &&
      error.getStatus() === 401 &&
      error.message === 'Vui lòng kiểm tra lại thông tin đăng nhập',
  );
});

test('duplicate registration returns the user-facing account message', async () => {
  const controller = createController({ code: 2, details: 'AUTH_USERNAME_TAKEN' }, 'register');

  await assert.rejects(
    controller.register({ username: 'existing', password: 'password', phone: '0912345678' }),
    (error: unknown) =>
      error instanceof ConflictException &&
      error.getStatus() === 409 &&
      error.message === 'Bạn không thể sử dụng tài khoản này',
  );
});

test('registration requires a non-blank phone number', async () => {
  const controller = createController({}, 'register');

  await assert.rejects(
    controller.register({ username: 'new-user', password: 'password', phone: '  ' }),
    (error: unknown) =>
      error instanceof BadRequestException &&
      error.getStatus() === 400 &&
      error.message === 'Vui lòng nhập số điện thoại',
  );
});

test('unexpected authentication service errors are reported as gateway failures', async () => {
  const controller = createController({ code: 2, details: 'service failure' }, 'login');

  await assert.rejects(
    controller.login({ username: 'user', password: 'password' }),
    (error: unknown) => error instanceof BadGatewayException && error.getStatus() === 502,
  );
});
