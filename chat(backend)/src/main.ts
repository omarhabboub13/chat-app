import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { join, extname } from 'path';
import { NestExpressApplication } from '@nestjs/platform-express';
import * as express from 'express';
import * as fs from 'fs';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Enable CORS
  app.enableCors({
    origin: '*',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });

  // Ensure uploads directory exists
  const uploadsPath = join(process.cwd(), 'uploads');
  const messagesPath = join(uploadsPath, 'messages');

  if (!fs.existsSync(uploadsPath)) {
    fs.mkdirSync(uploadsPath, { recursive: true });
    console.log('Created uploads directory');
  }

  if (!fs.existsSync(messagesPath)) {
    fs.mkdirSync(messagesPath, { recursive: true });
    console.log('Created messages directory');
  }

  // Configure static file serving
  app.use(
    '/uploads',
    express.static(uploadsPath, {
      index: false,
      dotfiles: 'deny',
      setHeaders: (res, filePath) => {
        const ext = extname(filePath).toLowerCase().slice(1); // remove the dot
        const imageTypes = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
        if (imageTypes.includes(ext)) {
          res.setHeader(
            'Content-Type',
            `image/${ext === 'jpg' ? 'jpeg' : ext}`,
          );
          res.setHeader('Cache-Control', 'public, max-age=3600');
        }
      },
    }),
  );

  console.log('Static files configuration:');
  console.log('- Uploads path:', uploadsPath);
  console.log('- Messages path:', messagesPath);
  console.log(
    `- URL pattern: http://localhost:3000/uploads/messages/filename.ext`,
  );

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`Application running on: http://localhost:${port}`);

  if (fs.existsSync(messagesPath)) {
    const files = fs.readdirSync(messagesPath);
    console.log('Existing files in messages folder:', files);
  }
}

bootstrap();
