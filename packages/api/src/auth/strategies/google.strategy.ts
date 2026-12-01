import { Injectable } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { Strategy, VerifyCallback } from 'passport-google-oauth20'
import { ConfigService } from '@nestjs/config'

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(configService: ConfigService) {
    super({
      clientID: configService.get<string>('GOOGLE_CLIENT_ID', 'pending_google_client_id'),
      clientSecret: configService.get<string>('GOOGLE_CLIENT_SECRET', 'pending_google_client_secret'),
      callbackURL: configService.get<string>(
        'GOOGLE_CALLBACK_URL',
        'http://localhost:4000/api/v1/auth/google/callback',
      ),
      scope: ['email', 'profile'],
    })
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: any,
    done: VerifyCallback,
  ): Promise<any> {
    const email = profile?.emails?.[0]?.value ?? ''
    const firstName = profile?.name?.givenName ?? ''
    const lastName = profile?.name?.familyName ?? ''
    const fullName =
      profile?.displayName || `${firstName} ${lastName}`.trim() || 'Daastaan Traveller'
    const avatarUrl = profile?.photos?.[0]?.value

    done(null, {
      googleId: profile.id,
      email,
      name: fullName,
      avatarUrl,
    })
  }
}
