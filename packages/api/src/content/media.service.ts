import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

@Injectable()
export class MediaService {
  private configureCloudinary() {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      throw new ServiceUnavailableException(
        'Cloudinary credentials (CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET) are not configured',
      );
    }
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
    return { cloudName, apiKey, apiSecret };
  }

  createUploadSignature(folder = 'daastaan/reviews') {
    const { cloudName, apiKey, apiSecret } = this.configureCloudinary();
    const timestamp = Math.round(Date.now() / 1000);
    const cleanFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '');
    const signature = cloudinary.utils.api_sign_request(
      { timestamp, folder: cleanFolder },
      apiSecret,
    );

    return {
      cloudName,
      apiKey,
      timestamp,
      folder: cleanFolder,
      signature,
    };
  }

  async uploadImageBuffer(
    file: { buffer: Buffer; mimetype: string; size: number; originalname?: string },
    folder = 'daastaan/reviews',
  ): Promise<{ url: string; publicId: string; width?: number; height?: number }> {
    if (!file || !file.buffer || file.size === 0) {
      throw new BadRequestException('Image file is required');
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException('Only JPEG, PNG, and WebP images are supported');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new BadRequestException('Image exceeds 5 MB maximum upload limit');
    }

    this.configureCloudinary();
    const cleanFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '');

    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: cleanFolder,
          resource_type: 'image',
        },
        (error, result) => {
          if (error || !result) {
            return reject(
              new BadRequestException(error?.message || 'Cloudinary upload failed'),
            );
          }
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            width: result.width,
            height: result.height,
          });
        },
      );
      stream.end(file.buffer);
    });
  }
}
