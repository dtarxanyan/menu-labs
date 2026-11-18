import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { storageConfiguration } from './storage.config';
import { StorageManager } from './storage-manager';

/**
 * Every file the platform keeps, through disks chosen by configuration (ADR-0029). A
 * foundation module, as `database`: any module may import it, and it imports none of
 * theirs (ADR-0027, as amended). It knows no partner and no restaurant.
 */
@Module({
  providers: [
    {
      provide: StorageManager,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) =>
        new StorageManager(
          storageConfiguration((name) => configService.get<string>(name)),
        ),
    },
  ],
  exports: [StorageManager],
})
export class StorageModule {}
