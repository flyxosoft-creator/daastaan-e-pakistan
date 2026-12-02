import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';

export interface CreateBlogInput {
  slug: string;
  title: string;
  excerpt: string;
  coverImage?: string;
  content: string;
  category: string;
  tags?: string[];
  readTimeMin?: number;
  isPublished?: boolean;
  seoTitle?: string;
  seoDesc?: string;
}

export interface CreateFaqInput {
  question: string;
  answer: string;
  category: string;
  sortOrder?: number;
  isActive?: boolean;
}

@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getBlogPosts() {
    return this.prisma.blogPost.findMany({
      where: { isPublished: true },
      orderBy: { publishedAt: 'desc' },
      select: {
        id: true,
        slug: true,
        title: true,
        excerpt: true,
        coverImage: true,
        category: true,
        tags: true,
        readTimeMin: true,
        publishedAt: true,
      },
    });
  }

  async getBlogPostBySlug(slug: string) {
    const post = await this.prisma.blogPost.findUnique({ where: { slug } });
    if (!post || !post.isPublished) {
      throw new NotFoundException(`Story '${slug}' not found`);
    }
    return post;
  }

  async getFaqs() {
    return this.prisma.faq.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  // ─── Admin CMS ────────────────────────────────────────────────────────────

  async getBlogPostsAdmin() {
    return this.prisma.blogPost.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async createBlogPost(input: CreateBlogInput, adminId?: string) {
    const cleanSlug = input.slug.toLowerCase().trim().replace(/\s+/g, '-');
    const existing = await this.prisma.blogPost.findUnique({ where: { slug: cleanSlug } });
    if (existing) throw new ConflictException(`Slug '${cleanSlug}' already exists`);

    const isPublished = Boolean(input.isPublished);
    const created = await this.prisma.blogPost.create({
      data: {
        slug: cleanSlug,
        title: input.title.trim(),
        excerpt: input.excerpt.trim(),
        coverImage:
          input.coverImage ||
          'https://images.unsplash.com/photo-1598890777032-bde835ba27c2?q=80&w=1200&auto=format&fit=crop',
        content: input.content,
        category: input.category.trim(),
        tags: input.tags || [],
        readTimeMin: Number(input.readTimeMin) || 5,
        isPublished,
        publishedAt: isPublished ? new Date() : null,
        seoTitle: input.seoTitle || null,
        seoDesc: input.seoDesc || null,
        authorId: adminId || 'admin',
      },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'BLOG_POST_CREATED',
      entityType: 'BlogPost',
      entityId: created.id,
    });
    return created;
  }

  async updateBlogPost(
    id: string,
    input: Partial<CreateBlogInput>,
    adminId?: string,
  ) {
    const existing = await this.prisma.blogPost.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Blog post not found');

    const updated = await this.prisma.blogPost.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.excerpt !== undefined ? { excerpt: input.excerpt.trim() } : {}),
        ...(input.content !== undefined ? { content: input.content } : {}),
        ...(input.category !== undefined ? { category: input.category.trim() } : {}),
        ...(input.coverImage !== undefined ? { coverImage: input.coverImage } : {}),
        ...(input.readTimeMin !== undefined ? { readTimeMin: Number(input.readTimeMin) } : {}),
        ...(input.isPublished !== undefined
          ? {
              isPublished: input.isPublished,
              publishedAt:
                input.isPublished && !existing.publishedAt ? new Date() : existing.publishedAt,
            }
          : {}),
      },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'BLOG_POST_UPDATED',
      entityType: 'BlogPost',
      entityId: id,
    });
    return updated;
  }

  async deleteBlogPost(id: string, adminId?: string) {
    const existing = await this.prisma.blogPost.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Blog post not found');

    await this.prisma.blogPost.delete({ where: { id } });
    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'BLOG_POST_DELETED',
      entityType: 'BlogPost',
      entityId: id,
    });
    return { deleted: true, id };
  }

  async getFaqsAdmin() {
    return this.prisma.faq.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  async createFaq(input: CreateFaqInput, adminId?: string) {
    const created = await this.prisma.faq.create({
      data: {
        question: input.question.trim(),
        answer: input.answer.trim(),
        category: input.category.trim(),
        sortOrder: Number(input.sortOrder) || 0,
        isActive: input.isActive ?? true,
      },
    });
    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'FAQ_CREATED',
      entityType: 'Faq',
      entityId: created.id,
    });
    return created;
  }

  async updateFaq(id: string, input: Partial<CreateFaqInput>) {
    return this.prisma.faq.update({
      where: { id },
      data: {
        ...(input.question !== undefined ? { question: input.question.trim() } : {}),
        ...(input.answer !== undefined ? { answer: input.answer.trim() } : {}),
        ...(input.category !== undefined ? { category: input.category.trim() } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: Number(input.sortOrder) } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
  }

  async deleteFaq(id: string) {
    await this.prisma.faq.delete({ where: { id } });
    return { deleted: true, id };
  }
}
