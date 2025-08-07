// src/modules/korba/yefelpos.module.ts (renamed from korba.module.ts)
import { Module } from '@nestjs/common';
import { YefelposService } from './yefelpos.service';
import { KorbaConfigService } from './yefelpos.config.service';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [ConfigModule],
  providers: [YefelposService, KorbaConfigService],
  exports: [YefelposService],
})
export class YefelposModule {}
