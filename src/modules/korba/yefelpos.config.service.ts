// src/modules/korba/yefelpos.config.service.ts
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from '../../config/configuration.interface';

@Injectable()
export class KorbaConfigService {
  constructor(private configService: ConfigService<AppConfig>) {}

  // Keep this as the company ID seems to be required by both
  get clientId(): number {
    return this.configService.get('KORBA_CLIENT_ID', { infer: true })!;
  }

  // New getter for the Yefelpos base URL
  get yefelposBaseUrl(): string {
    return this.configService.get('YEFELPOS_BASE_URL', { infer: true })!;
  }
}
