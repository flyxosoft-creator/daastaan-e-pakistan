import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PromoCodesService, CreatePromoCodeInput } from './promo-codes.service';
import { PackageTier } from '@prisma/client';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('PromoCodes')
@Controller({ path: 'promo-codes', version: '1' })
export class PromoCodesController {
  constructor(private readonly promoCodesService: PromoCodesService) {}

  @Post('validate')
  @ApiOperation({ summary: 'Validate promo code during checkout' })
  async validateCode(
    @Body()
    body: {
      code: string;
      amountPkr: number;
      tier?: PackageTier;
      userId?: string;
    },
  ) {
    return this.promoCodesService.validateCode(body.code, body.amountPkr, {
      tier: body.tier,
      userId: body.userId,
    });
  }

  @Get()
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all promo codes and redemption counts (Admin)' })
  async listPromoCodes() {
    return this.promoCodesService.findAllAdmin();
  }

  @Post()
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new promo code (Admin)' })
  async createPromoCode(
    @Body() body: CreatePromoCodeInput,
    @CurrentUser() admin: any,
  ) {
    return this.promoCodesService.create(body, admin?.id);
  }

  @Patch(':id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update or toggle promo code (Admin)' })
  async updatePromoCode(
    @Param('id') id: string,
    @Body() body: Partial<CreatePromoCodeInput>,
    @CurrentUser() admin: any,
  ) {
    return this.promoCodesService.update(id, body, admin?.id);
  }

  @Delete(':id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete promo code (Admin)' })
  async deletePromoCode(@Param('id') id: string, @CurrentUser() admin: any) {
    return this.promoCodesService.remove(id, admin?.id);
  }
}
