import { BadRequestException, Controller, Post, Body, UnauthorizedException } from '@nestjs/common';
import { GrpcMethod, RpcException } from '@nestjs/microservices';
import { AuthService } from './auth.service';

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('auth/login')
  async login(@Body() body: { username: string; password: string }) {
    return this.authService.login(body.username, body.password);
  }

  @Post('auth/register')
  async register(@Body() body: { username: string; password: string; phone: string; createdBy?: string }) {
    return this.authService.register(body.username, body.password, body.phone, body.createdBy);
  }

  @Post('auth/refresh')
  async refresh(@Body() body: { refresh_token: string }) {
    return this.authService.refresh(body.refresh_token);
  }

  @Post('auth/forgot-password')
  async forgotPassword(@Body() body: { username: string }) {
    return this.authService.forgotPassword(body.username);
  }

  @Post('auth/change-password')
  async changePassword(@Body() body: { userId: number; currentPassword: string; newPassword: string }) {
    return this.authService.changePassword(body.userId, body.currentPassword, body.newPassword);
  }

  @GrpcMethod('AuthService', 'Login')
  async loginGrpc(data: { username: string; password: string }) {
    try {
      return await this.authService.login(data.username, data.password);
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw new RpcException('AUTH_INVALID_CREDENTIALS');
      }
      throw error;
    }
  }

  @GrpcMethod('AuthService', 'Register')
  async registerGrpc(data: { username: string; password: string; phone: string; createdBy?: string }) {
    try {
      return await this.authService.register(data.username, data.password, data.phone, data.createdBy);
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw new RpcException('AUTH_USERNAME_TAKEN');
      }
      if (error instanceof BadRequestException) {
        throw new RpcException('AUTH_PHONE_REQUIRED');
      }
      throw error;
    }
  }

  @GrpcMethod('AuthService', 'Refresh')
  refreshGrpc(data: { refresh_token: string }) {
    return this.authService.refresh(data.refresh_token);
  }

  @GrpcMethod('AuthService', 'ForgotPassword')
  forgotPasswordGrpc(data: { username: string }) {
    return this.authService.forgotPassword(data.username);
  }

  @GrpcMethod('AuthService', 'ChangePassword')
  changePasswordGrpc(data: { userId: number; currentPassword: string; newPassword: string }) {
    return this.authService.changePassword(data.userId, data.currentPassword, data.newPassword);
  }
}
