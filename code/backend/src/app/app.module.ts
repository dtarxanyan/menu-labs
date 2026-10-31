import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { localSettingsFiles, validateSettings } from '../config/configuration';
import { DatabaseModule } from '../database/database.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: localSettingsFiles,
      validate: validateSettings,
    }),
    DatabaseModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
