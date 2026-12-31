import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { AuthService } from './auth.service';
import { readBearerToken } from './jwt.strategy';

import { ChangePasswordDto, LoginDto, RefreshTokenDto } from './dto/auth.dto';

@ApiTags('Xác thực')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Đăng nhập' })
  @ApiResponse({
    status: 200,
    description: 'Access token, refresh token và thông tin user',
  })
  @ApiResponse({
    status: 401,
    description: 'Sai email/mật khẩu hoặc tài khoản bị khóa',
  })
  @ApiResponse({ status: 429, description: 'Quá nhiều lần đăng nhập thất bại' })
  login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.authService.login(dto, req);
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Làm mới access token (rotation refresh token)' })
  @ApiResponse({
    status: 200,
    description: 'Access token mới và refresh token mới',
  })
  @ApiResponse({
    status: 401,
    description: 'Refresh token hết hạn hoặc không hợp lệ',
  })
  refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    return this.authService.refresh(dto.refreshToken, req);
  }

  @Post('logout')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Đăng xuất (blacklist access token, revoke refresh token)',
  })
  @ApiResponse({ status: 200, description: 'Đăng xuất thành công' })
  logout(
    @CurrentUser('id') userId: string,
    @Req() req: Request,
    @Body('refreshToken') refreshToken?: string,
  ) {
    const accessToken = readBearerToken(req);
    return this.authService.logout(userId, accessToken || '', refreshToken);
  }

  @Post('revoke-all-sessions')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Thu hồi tất cả phiên đăng nhập (đăng xuất tất cả thiết bị)',
  })
  @ApiResponse({ status: 200, description: 'Đã thu hồi tất cả refresh token' })
  revokeAllSessions(@CurrentUser('id') userId: string) {
    return this.authService.revokeAllRefreshTokens(userId);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy thông tin user hiện tại' })
  @ApiResponse({ status: 200, description: 'Thông tin user' })
  @ApiResponse({ status: 401, description: 'Token không hợp lệ' })
  me(@CurrentUser('id') userId: string) {
    return this.authService.getMe(userId);
  }

  @Post('change-password')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đổi mật khẩu (revoke tất cả refresh token)' })
  @ApiResponse({
    status: 200,
    description: 'Đổi mật khẩu thành công, cần đăng nhập lại',
  })
  @ApiResponse({ status: 400, description: 'Mật khẩu hiện tại không đúng' })
  @ApiResponse({
    status: 429,
    description: 'Nhập sai mật khẩu hiện tại quá nhiều lần',
  })
  changePassword(
    @CurrentUser('id') userId: string,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(userId, dto);
  }
}
