// src/modules/korba/korba.config.service.ts
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from '../../config/configuration.interface';

@Injectable()
export class KorbaConfigService {
  constructor(private configService: ConfigService<AppConfig>) {}

  get secretKey(): string {
    return this.configService.get('KORBA_HMAC_SECRET_KEY', { infer: true })!;
  }

  get clientKey(): string {
    return this.configService.get('KORBA_HMAC_CLIENT_KEY', { infer: true })!;
  }

  get clientId(): number {
    return this.configService.get('KORBA_CLIENT_ID', { infer: true })!;
  }

  get callbackUrl(): string {
    return this.configService.get('KORBA_CALLBACK_URL', { infer: true })!;
  }

  get baseUrl(): string {
    return 'https://xchange.korba365.com/api/v1.0/';
  }
}
