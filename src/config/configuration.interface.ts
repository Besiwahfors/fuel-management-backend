export interface AppConfig {
  NODE_ENV: 'development' | 'production' | 'test';
  DB_HOST: string;
  DB_PORT: number;
  DB_USERNAME: string;
  DB_PASSWORD: string;
  DB_DATABASE: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  SSL_MODE: 'require' | 'allow' | 'prefer' | 'disable';
  KORBA_HMAC_SECRET_KEY: string;
  KORBA_HMAC_CLIENT_KEY: string;
  KORBA_CLIENT_ID: number;
  KORBA_CALLBACK_URL: string;
  DB_SSL: boolean; // <--- ADD THIS LINE
}
