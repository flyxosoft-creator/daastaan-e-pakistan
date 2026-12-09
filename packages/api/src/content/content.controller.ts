import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import {
  ContentService,
  CreateBlogInput,
  CreateFaqInput,
  ContactInquiryInput,
} from './content.service';
import { MediaService } from './media.service';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Content')
@Controller({ path: 'content', version: '1' })
export class ContentController {
  constructor(
    private readonly contentService: ContentService,
    private readonly mediaService: MediaService,
  ) {}

  @Get('blog')
  @ApiOperation({ summary: 'Get published blog posts' })
  async getBlogPosts() {
    return this.contentService.getBlogPosts();
  }

  @Get('blog/admin/all')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all blog posts including drafts (Admin)' })
  async getBlogPostsAdmin() {
    return this.contentService.getBlogPostsAdmin();
  }

  @Get('blog/:slug')
  @ApiOperation({ summary: 'Get single published blog post by slug' })
  async getBlogPost(@Param('slug') slug: string) {
    return this.contentService.getBlogPostBySlug(slug);
  }

  @Post('blog')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create blog article (Admin)' })
  async createBlogPost(@Body() body: CreateBlogInput, @CurrentUser() admin: any) {
    return this.contentService.createBlogPost(body, admin?.id);
  }

  @Patch('blog/:id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update blog article (Admin)' })
  async updateBlogPost(
    @Param('id') id: string,
    @Body() body: Partial<CreateBlogInput>,
    @CurrentUser() admin: any,
  ) {
    return this.contentService.updateBlogPost(id, body, admin?.id);
  }

  @Delete('blog/:id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete blog article (Admin)' })
  async deleteBlogPost(@Param('id') id: string, @CurrentUser() admin: any) {
    return this.contentService.deleteBlogPost(id, admin?.id);
  }

  @Get('faq')
  @ApiOperation({ summary: 'Get active FAQ accordion questions & answers' })
  async getFaqs() {
    return this.contentService.getFaqs();
  }

  @Get('faq/admin/all')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all FAQs (Admin)' })
  async getFaqsAdmin() {
    return this.contentService.getFaqsAdmin();
  }

  @Post('faq')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create FAQ entry (Admin)' })
  async createFaq(@Body() body: CreateFaqInput, @CurrentUser() admin: any) {
    return this.contentService.createFaq(body, admin?.id);
  }

  @Patch('faq/:id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update FAQ entry (Admin)' })
  async updateFaq(@Param('id') id: string, @Body() body: Partial<CreateFaqInput>) {
    return this.contentService.updateFaq(id, body);
  }

  @Delete('faq/:id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete FAQ entry (Admin)' })
  async deleteFaq(@Param('id') id: string) {
    return this.contentService.deleteFaq(id);
  }

  @Post('contact')
  @ApiOperation({ summary: 'Submit a public contact / custom trip inquiry' })
  async submitContact(@Body() body: ContactInquiryInput, @Req() req: any) {
    return this.contentService.submitContactInquiry(body, req?.ip);
  }

  @Post('media/signature')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate signed Cloudinary upload signature for authenticated user' })
  createUploadSignature(@Query('folder') folder?: string) {
    return this.mediaService.createUploadSignature(folder || 'daastaan/reviews');
  }

  @Post('media/upload')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Upload image file to Cloudinary and return secure URL' })
  async uploadMedia(
    @UploadedFile() file: any,
    @Query('folder') folder?: string,
  ) {
    return this.mediaService.uploadImageBuffer(file, folder || 'daastaan/reviews');
  }
}
