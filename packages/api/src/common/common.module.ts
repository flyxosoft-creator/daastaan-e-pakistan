import { Global, Module } from '@nestjs/common';
import { CryptoService } from './crypto.service';
import { AuditService } from './audit.service';
import { FxService } from './fx.service';

@Global()
@Module({
  providers: [CryptoService, AuditService, FxService],
  exports: [CryptoService, AuditService, FxService],
})
export class CommonModule {}
