import { NestFactory } from '@nestjs/core'
import { ValidationPipe, VersioningType } from '@nestjs/common'
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger'
import { ConfigService } from '@nestjs/config'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import compression from 'compression'
import { AppModule } from './app.module'
import {
  ObservabilityService,
  SentryExceptionFilter,
} from './common/observability.service'

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log', 'debug'],
    rawBody: true,
  })

  const configService = app.get(ConfigService)
  const port = configService.get<number>('PORT', 4000)
  const isProduction = configService.get<string>('NODE_ENV') === 'production'

  // ─── Security Middleware ──────────────────────────────────────────────────
  app.use(
    helmet({
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: isProduction,
    }),
  )
  app.use(cookieParser())
  app.use(compression())

  // ─── CORS ─────────────────────────────────────────────────────────────────
  app.enableCors({
    origin: configService.get<string>('ALLOWED_ORIGINS', 'http://localhost:3000').split(','),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  })

  // ─── Global Prefix & Versioning ───────────────────────────────────────────
  app.setGlobalPrefix('api')
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' })

  // ─── Validation Pipe ──────────────────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  )

  const observability = app.get(ObservabilityService)
  app.useGlobalFilters(new SentryExceptionFilter(observability))

  // ─── Swagger / OpenAPI (Admin/Token-gated in production per FR-186) ──────
  const docsConfig = new DocumentBuilder()
    .setTitle('Daastaan-e-Pakistan API')
    .setDescription('REST API for the Daastaan-e-Pakistan tourism marketplace')
    .setVersion('1.0')
    .addBearerAuth()
    .addCookieAuth('session')
    .addTag('Auth', 'Authentication & session management')
    .addTag('Users', 'Customer profile management')
    .addTag('Cities', 'City catalog & SEO pages')
    .addTag('Packages', 'Package listings & catalog')
    .addTag('Guides', 'Guide profiles & availability')
    .addTag('Bookings', 'Booking flow & state management')
    .addTag('Payments', 'Stripe & Safepay payment processing')
    .addTag('Reviews', 'Review submission & moderation')
    .addTag('Safety', 'SOS alerts & live trip tracking')
    .addTag('Referrals', 'Referral codes & credit wallet')
    .addTag('PromoCodes', 'Promo code management')
    .addTag('Newsletter', 'Newsletter subscription')
    .addTag('Content', 'Blog, FAQ & static page content')
    .addTag('Analytics', 'Admin analytics & reporting')
    .build()

  if (isProduction) {
    const httpAdapter = app.getHttpAdapter()
    httpAdapter.use('/api/docs', (req: any, res: any, next: any) => {
      const docsToken = process.env.DOCS_ACCESS_TOKEN
      const headerToken = req.headers?.['x-docs-token'] || req.query?.token
      if (docsToken && headerToken === docsToken) {
        return next()
      }
      const auth = String(req.headers?.authorization || '')
      if (auth.startsWith('Bearer ') && auth.length > 20) {
        return next()
      }
      return res.status(403).json({
        statusCode: 403,
        message: 'OpenAPI documentation is restricted in production',
        error: { code: 'FORBIDDEN', message: 'OpenAPI documentation is restricted in production' },
      })
    })
  }

  const document = SwaggerModule.createDocument(app, docsConfig)
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  })
  if (!isProduction) {
    console.log(`📚 Swagger docs: http://localhost:${port}/api/docs`)
  }

  await app.listen(port)
  console.log(`🚀 Daastaan-e-Pakistan API running on http://localhost:${port}/api/v1`)
}

bootstrap()

