import { Injectable, UnauthorizedException } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { ConfigService } from '@nestjs/config'
import { AuthService } from '../auth.service'

export interface JwtPayload {
  sub: string
  email: string
  sessionToken?: string
  isAdmin?: boolean
  role?: string
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly authService: AuthService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req: any) => req?.cookies?.['dep_session'] ?? null,
        (req: any) => req?.cookies?.['dep_admin_session'] ?? null,
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>(
        'JWT_SECRET',
        'daastaan_jwt_super_secret_development_key_2026',
      ),
    })
  }

  async validate(payload: JwtPayload) {
    if (!payload?.sub) {
      throw new UnauthorizedException('Invalid authentication token')
    }

    if (payload.isAdmin) {
      const admin = await this.authService.validateAdmin(payload.sub)
      if (!admin) {
        throw new UnauthorizedException('Admin account is inactive or not found')
      }
      return admin
    }

    if (payload.sessionToken) {
      const user = await this.authService.validateSession(payload.sessionToken)
      if (!user) {
        throw new UnauthorizedException('Session has expired')
      }
      return {
        ...this.authService.sanitiseUser(user),
        isAdmin: payload.isAdmin ?? false,
        role: payload.role,
      }
    }

    return {
      id: payload.sub,
      email: payload.email,
      isAdmin: payload.isAdmin ?? false,
      role: payload.role,
    }
  }
}
