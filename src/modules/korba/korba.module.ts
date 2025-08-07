import { Module } from '@nestjs/common';
import { KorbaService } from './korba.service';
import { KorbaConfigService } from './korba.config.service';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [ConfigModule],
  providers: [KorbaConfigService, KorbaService],
  exports: [KorbaService],
})
export class KorbaModule {}
