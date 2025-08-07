import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { StationsModule } from './modules/stations/stations.module';
import { AttendantsModule } from './modules/attendants/attendants.module';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { SettingsModule } from './modules/settings/settings.module';
import { YefelposModule } from './modules/korba/yefelpos.module';
import { SalesClosuresModule } from './modules/sales-closures/sales-closures.module';
import { PermissionsModule } from './modules/permissions/permissions.module';
import * as Joi from 'joi';
import { AppConfig } from './config/configuration.interface';

@Module({
  imports: [
    ConfigModule.forRoot({
      validationSchema: Joi.object<AppConfig>({
        NODE_ENV: Joi.string()
          .valid('development', 'production', 'test')
          .default('development'),
        DB_HOST: Joi.string().required(),
        DB_PORT: Joi.number().default(3306),
        DB_USERNAME: Joi.string().required(),
        DB_PASSWORD: Joi.string().required(),
        DB_DATABASE: Joi.string().required(),
        JWT_SECRET: Joi.string().required(),
        JWT_EXPIRES_IN: Joi.string().default('3600s'),
        SSL_MODE: Joi.string()
          .valid('require', 'allow', 'prefer', 'disable')
          .default('disable'),
        KORBA_CLIENT_ID: Joi.number().required(),
        YEFELPOS_BASE_URL: Joi.string().uri().required(),
        DB_SSL: Joi.boolean().default(false),
      }),
      validationOptions: {
        abortEarly: true,
      },
      isGlobal: true,
    }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService<AppConfig>) => ({
        type: 'mysql',
        host: config.get('DB_HOST', { infer: true }) as string,
        port: config.get('DB_PORT', { infer: true }) as number,
        username: config.get('DB_USERNAME', { infer: true }) as string,
        password: config.get('DB_PASSWORD', { infer: true }) as string,
        database: config.get('DB_DATABASE', { infer: true }) as string,
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        synchronize: config.get('NODE_ENV', { infer: true }) === 'development',
        logging: config.get('NODE_ENV', { infer: true }) === 'development',
        migrations: [__dirname + '/migrations/**/*{.ts,.js}'],
        ssl: config.get('DB_SSL', { infer: true })
          ? { rejectUnauthorized: false }
          : false,
      }),
      inject: [ConfigService],
    }),

    AuthModule,
    UsersModule,
    StationsModule,
    AttendantsModule,
    TransactionsModule,
    SettingsModule,
    YefelposModule,
    SalesClosuresModule,
    PermissionsModule,
  ],
})
export class AppModule {}
