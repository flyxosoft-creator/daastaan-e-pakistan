import {
  Controller,
  Post,
  Patch,
  Delete,
  Get,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ReviewsService, SubmitReviewInput } from './reviews.service';
import { ReviewStatus } from '@prisma/client';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Reviews')
@Controller({ path: 'reviews', version: '1' })
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit verified customer review post-trip' })
  async submitReview(
    @CurrentUser() user: any,
    @Body() body: SubmitReviewInput,
  ) {
    return this.reviewsService.submit(user.id, body);
  }

  @Get('featured')
  @ApiOperation({ summary: 'Get latest approved public reviews' })
  async getFeatured(@Query('limit') limit?: string) {
    return this.reviewsService.findFeatured(limit ? parseInt(limit, 10) : 6);
  }

  @Get('package/:packageId')
  @ApiOperation({ summary: 'Get approved reviews for a specific package' })
  async getPackageReviews(@Param('packageId') packageId: string) {
    return this.reviewsService.findByPackage(packageId);
  }

  // ─── Admin Moderation Queue ────────────────────────────────────────────────

  @Get()
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all customer reviews for moderation (Admin)' })
  async listAdmin(
    @Query('status') status?: ReviewStatus,
    @Query('search') search?: string,
  ) {
    return this.reviewsService.findAllAdmin({ status, search });
  }

  @Patch(':id/moderate')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Approve, reject, or hide a review and recompute package rating (Admin)' })
  async moderate(
    @Param('id') id: string,
    @Body() body: { status: ReviewStatus; rejectionReason?: string },
    @CurrentUser() admin: any,
  ) {
    return this.reviewsService.moderateAdmin(
      id,
      body.status,
      body.rejectionReason,
      admin?.id,
    );
  }

  @Delete(':id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a review permanently (Admin)' })
  async remove(@Param('id') id: string, @CurrentUser() admin: any) {
    return this.reviewsService.removeAdmin(id, admin?.id);
  }
}
