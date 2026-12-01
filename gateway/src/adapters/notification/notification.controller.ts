import { BadRequestException, Controller, Delete, Get, Post, Body, Param, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../domain/identity/jwt-auth.guard';
import { NotificationService } from '../../application/notification/notification.service';

@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @UseGuards(JwtAuthGuard)
  @Post('devices')
  async registerDevice(
    @Body() body: { pushToken: string },
    @Req() request: { user?: { id?: number | string } },
  ) {
    if (typeof body?.pushToken !== 'string' || !body.pushToken || body.pushToken.length > 255) {
      throw new BadRequestException('pushToken must be a non-empty string of at most 255 characters');
    }
    if (!request.user?.id) {
      throw new BadRequestException('authenticated user is required');
    }
    return this.notificationService.registerDevice(String(request.user.id), body.pushToken);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('devices')
  async unregisterDevice(
    @Body() body: { pushToken: string },
    @Req() request: { user?: { id?: number | string } },
  ) {
    if (typeof body?.pushToken !== 'string' || !body.pushToken || body.pushToken.length > 255) {
      throw new BadRequestException('pushToken must be a non-empty string of at most 255 characters');
    }
    if (!request.user?.id) {
      throw new BadRequestException('authenticated user is required');
    }
    return this.notificationService.unregisterDevice(String(request.user.id), body.pushToken);
  }

  @Get('user/:userId')
  async getUserNotifications(@Param('userId') userId: string) {
    return this.notificationService.getUserNotifications(userId);
  }

  @Post(':id/read')
  async markAsRead(@Param('id') id: string) {
    return this.notificationService.markAsRead(id);
  }
}
