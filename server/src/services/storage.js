import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';
import { env, hasCloudinaryConfig } from '../config/env.js';

if (hasCloudinaryConfig()) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
};

export async function storeUploadedImage(file, subfolder = 'general') {
  if (!file || !file.buffer) {
    throw new Error('No file provided');
  }

  if (hasCloudinaryConfig()) {
    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `${env.cloudinary.folder}/${subfolder}`,
          resource_type: 'image',
        },
        (error, result) => {
          if (error) return reject(error);
          return resolve(result);
        }
      );
      stream.end(file.buffer);
    });
    return {
      url: uploadResult.secure_url,
      provider: 'cloudinary',
    };
  }

  // Persistent local storage under server/uploads/<subfolder>
  const targetDir = path.join(env.uploadsDir, subfolder);
  fs.mkdirSync(targetDir, { recursive: true });

  const ext = MIME_TO_EXT[file.mimetype] || '.png';
  const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const fullPath = path.join(targetDir, uniqueName);
  fs.writeFileSync(fullPath, file.buffer);

  return {
    url: `/uploads/${subfolder}/${uniqueName}`,
    provider: 'local',
  };
}
