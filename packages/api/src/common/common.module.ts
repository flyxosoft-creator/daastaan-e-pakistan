import { Global, Module } from '@nestjs/common';
import { CryptoService } from './crypto.service';
import { AuditService } from './audit.service';
import { FxService } from './fx.service';
import { ObservabilityService } from './observability.service';

@Global()
@Module({
  providers: [CryptoService, AuditService, FxService, ObservabilityService],
  exports: [CryptoService, AuditService, FxService, ObservabilityService],
})
export class CommonModule {}
