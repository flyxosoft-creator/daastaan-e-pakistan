import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  Headers,
  UseGuards,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger'
import { AuthService } from './auth.service'
import {
  SignupDto,
  LoginDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  VerifyEmailDto,
  GoogleSyncDto,
  AdminLoginDto,
  AdminInviteDto,
  AdminAcceptInviteDto,
} from './dto/signup.dto'
import { AdminRole } from '@prisma/client'
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'
import { AdminAuthGuard } from '../common/guards/admin-auth.guard'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { CurrentUser } from '../common/decorators/current-user.decorator'

@ApiTags('Auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private setAuthCookie(res: any, jwt: string, rememberMe = false) {
    const isProduction = this.configService.get<string>('NODE_ENV') === 'production'
    const maxAgeMs = (rememberMe ? 30 : 7) * 24 * 60 * 60 * 1000

    res.cookie('dep_session', jwt, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: maxAgeMs,
      path: '/',
    })
  }

  @Post('signup')
  @ApiOperation({ summary: 'Register a new traveller account' })
  async signup(
    @Body() dto: SignupDto,
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    const { user, sessionToken } = await this.authService.signup(dto, req.ip)
    const accessToken = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      sessionToken,
    })
    this.setAuthCookie(res, accessToken, false)
    return { user, accessToken }
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in with email & password' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    const { user, sessionToken } = await this.authService.login(
      dto.email,
      dto.password,
      dto.rememberMe ?? false,
      req.ip,
    )
    const accessToken = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      sessionToken,
    })
    this.setAuthCookie(res, accessToken, dto.rememberMe ?? false)
    return { user, accessToken }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Invalidate active session and clear auth cookie' })
  async logout(@Req() req: any, @Res({ passthrough: true }) res: any) {
    const token = req?.cookies?.['dep_session']
    if (token) {
      try {
        const decoded = this.jwtService.verify(token)
        if (decoded?.sessionToken) {
          await this.authService.logout(decoded.sessionToken)
        }
      } catch {
        // Ignore expired/invalid cookie on logout
      }
    }
    res.clearCookie('dep_session', { path: '/' })
    return { message: 'Signed out successfully' }
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate session token' })
  async refresh(@Req() req: any, @Res({ passthrough: true }) res: any) {
    const token =
      req?.cookies?.['dep_session'] ||
      req?.headers?.authorization?.replace('Bearer ', '')
    if (!token) {
      return { refreshed: false }
    }
    const decoded = this.jwtService.verify(token)
    const { sessionToken } = await this.authService.refreshSession(
      decoded.sessionToken,
    )
    const accessToken = this.jwtService.sign({
      sub: decoded.sub,
      email: decoded.email,
      sessionToken,
    })
    this.setAuthCookie(res, accessToken)
    return { refreshed: true, accessToken }
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify user email address using verification token' })
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    await this.authService.verifyEmail(dto.token)
    return { verified: true, message: 'Email address verified successfully' }
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset email' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.authService.forgotPassword(dto.email)
    return {
      message:
        'If an account exists with that email address, a password reset link has been sent.',
    }
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using token' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.authService.resetPassword(dto.token, dto.newPassword)
    return { message: 'Password updated successfully. You may now sign in.' }
  }

  @Get('google')
  @UseGuards(AuthGuard('google'))
  @ApiOperation({ summary: 'Initiate Google OAuth sign-in flow' })
  async googleAuth() {
    // Passport redirects to Google
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  @ApiOperation({ summary: 'Google OAuth callback handler' })
  async googleAuthRedirect(@Req() req: any, @Res() res: any) {
    const { user, sessionToken } = await this.authService.googleLogin(
      req.user,
      req.ip,
    )
    const accessToken = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      sessionToken,
    })
    this.setAuthCookie(res, accessToken, true)

    const frontendUrl = this.configService.get<string>(
      'FRONTEND_URL',
      'http://localhost:3000',
    )
    return res.redirect(`${frontendUrl}/dashboard`)
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated user session summary' })
  async me(@CurrentUser() user: any) {
    return user
  }

  @Post('google/sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sync verified NextAuth Google profile into PostgreSQL' })
  async googleSync(
    @Body() dto: GoogleSyncDto,
    @Headers('x-internal-auth') internalSecret: string,
    @Req() req: any,
  ) {
    const expectedSecret = this.configService.get<string>('INTERNAL_API_SECRET')
    if (expectedSecret && internalSecret !== expectedSecret) {
      throw new UnauthorizedException('Invalid internal synchronization signature')
    }
    const { user, sessionToken } = await this.authService.googleLogin(dto, req.ip)
    const accessToken = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      sessionToken,
    })
    return { user, accessToken }
  }

  @Post('admin/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate staff member against AdminUser table (supports TOTP 2FA)' })
  async adminLogin(
    @Body() dto: AdminLoginDto,
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    const admin = await this.authService.adminLogin(
      dto.email,
      dto.password,
      req.ip,
      dto.totpCode,
    )
    const accessToken = this.jwtService.sign({
      sub: admin.id,
      email: admin.email,
      isAdmin: true,
      role: admin.role,
    })
    const isProduction = this.configService.get<string>('NODE_ENV') === 'production'
    res.cookie('dep_admin_session', accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    })
    return { admin, accessToken }
  }

  @Get('admin/me')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated admin profile' })
  async adminMe(@CurrentUser() admin: any) {
    return admin
  }

  @Get('admin/staff')
  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles(AdminRole.SUPER_ADMIN as any)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all admin staff accounts (SUPER_ADMIN)' })
  async listAdmins() {
    return this.authService.listAdmins()
  }

  @Post('admin/invite')
  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles(AdminRole.SUPER_ADMIN as any)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Invite a new staff member (SUPER_ADMIN only)' })
  async inviteAdmin(@Body() dto: AdminInviteDto, @CurrentUser() admin: any) {
    return this.authService.inviteAdmin(
      dto.email,
      (dto.role as AdminRole) || AdminRole.OPS_ADMIN,
      admin.id,
    )
  }

  @Post('admin/accept-invite')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Accept staff invite token and create AdminUser password' })
  async acceptInvite(
    @Body() dto: AdminAcceptInviteDto,
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    const admin = await this.authService.acceptAdminInvite(
      dto.token,
      dto.name,
      dto.password,
      req.ip,
    )
    const accessToken = this.jwtService.sign({
      sub: admin.id,
      email: admin.email,
      isAdmin: true,
      role: admin.role,
    })
    const isProduction = this.configService.get<string>('NODE_ENV') === 'production'
    res.cookie('dep_admin_session', accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    })
    return { admin, accessToken }
  }

  @Post('admin/2fa/setup')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate TOTP 2FA secret and provisioning URI' })
  async setup2fa(@CurrentUser() admin: any) {
    return this.authService.setupAdmin2fa(admin.id)
  }

  @Post('admin/2fa/enable')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify 6-digit code and enable Admin 2FA' })
  async enable2fa(@CurrentUser() admin: any, @Body() body: { code: string }) {
    return this.authService.enableAdmin2fa(admin.id, body.code)
  }

  @Post('admin/2fa/disable')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify 6-digit code and disable Admin 2FA' })
  async disable2fa(@CurrentUser() admin: any, @Body() body: { code: string }) {
    return this.authService.disableAdmin2fa(admin.id, body.code)
  }
}
