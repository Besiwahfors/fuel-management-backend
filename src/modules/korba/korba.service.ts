import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import * as crypto from 'crypto';
import axios, { AxiosError } from 'axios';
import { KorbaConfigService } from './korba.config.service';

@Injectable()
export class KorbaService {
  private readonly logger = new Logger(KorbaService.name);

  constructor(private korbaConfig: KorbaConfigService) {
    if (
      !korbaConfig.secretKey ||
      !korbaConfig.clientKey ||
      !korbaConfig.clientId ||
      !korbaConfig.callbackUrl ||
      !korbaConfig.baseUrl
    ) {
      const errorMessage =
        'Korba API configuration is incomplete. Please check your .env file and Joi schema.';
      this.logger.error(errorMessage);
      throw new InternalServerErrorException(errorMessage);
    }
  }

  private generateHmacSignature(message: string): string {
    return crypto
      .createHmac('sha256', this.korbaConfig.secretKey)
      .update(message)
      .digest('hex');
  }

  // Corrected signature to match the call from transactions.service.ts
  public verifyCallbackHmac(
    receivedHmac: string,
    queryParameters: Record<string, any>,
  ): boolean {
    const paramsToVerify = { ...queryParameters };
    delete paramsToVerify.hmac;

    const message = this.sortAndFormatParamsForCallback(paramsToVerify);
    const expectedHmac = crypto
      .createHmac('sha256', this.korbaConfig.secretKey)
      .update(message)
      .digest('hex');

    this.logger.debug(
      `Callback HMAC verification: Message=${message}, Expected=${expectedHmac}, Received=${receivedHmac}`,
    );
    return expectedHmac === receivedHmac;
  }

  /**
   * Sorts all parameters alphabetically by key and formats them into a query string.
   * Numbers are formatted to 1 decimal place (toFixed(1)) as per Korba's documentation.
   */
  private sortAndFormatParams(params: Record<string, any>): string {
    const sortedKeys = Object.keys(params).sort();
    return sortedKeys
      .map((key) => {
        const originalValue = params[key];
        const formattedValue =
          typeof originalValue === 'number'
            ? originalValue.toFixed(1)
            : originalValue;
        return `${key}=${formattedValue}`;
      })
      .join('&');
  }

  /**
   * Sorts specific relevant parameters alphabetically by key and formats them.
   * This is used for verifying the HMAC signature received in Korba callbacks.
   * The AI's response specified the relevant fields for the callback HMAC.
   */
  private sortAndFormatParamsForCallback(params: Record<string, any>): string {
    // Only these parameters are used to generate the callback HMAC
    const relevantKeys = ['transaction_id', 'status', 'message'];

    const sortedKeys = relevantKeys
      .filter((key) => Object.prototype.hasOwnProperty.call(params, key))
      .sort();

    return sortedKeys.map((key) => `${key}=${params[key]}`).join('&');
  }

  async initiateMomoPayment(
    amount: number,
    customerNumber: string,
    networkCode: string,
    internalTransactionId: string, // Changed to string to match the T-... format
    description: string = 'Fuel Payment',
  ): Promise<{
    success: boolean;
    message: string;
    korbaTransactionId: string;
    korbaResponse?: any;
  }> {
    const payload = {
      customer_number: customerNumber,
      amount: amount,
      transaction_id: internalTransactionId,
      network_code: networkCode,
      callback_url: this.korbaConfig.callbackUrl,
      description: description,
      client_id: this.korbaConfig.clientId,
    };

    const message = this.sortAndFormatParams(payload);
    const hmacSignature = this.generateHmacSignature(message);

    this.logger.debug(`Korba Request Payload: ${JSON.stringify(payload)}`);
    this.logger.debug(`Korba Request Message (for HMAC): ${message}`);
    this.logger.debug(`Korba HMAC Signature: ${hmacSignature}`);
    this.logger.debug(
      `Korba Authorization Header: HMAC ${this.korbaConfig.clientKey}:${hmacSignature}`,
    );

    try {
      const response = await axios.post(
        `${this.korbaConfig.baseUrl}collect/`,
        payload,
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `HMAC ${this.korbaConfig.clientKey}:${hmacSignature}`,
          },
        },
      );

      this.logger.debug(`Korba Response: ${JSON.stringify(response.data)}`);

      if (response.data.success) {
        return {
          success: true,
          message: response.data.results,
          korbaTransactionId: internalTransactionId, // The ID we sent is the one we get back
          korbaResponse: response.data,
        };
      } else {
        const errorMessage =
          (response.data as { error_message?: string }).error_message ||
          'Korba payment initiation failed. No specific error message provided.';
        this.logger.error(`Korba API indicated failure: ${errorMessage}`);
        throw new InternalServerErrorException(
          `Korba payment initiation failed: ${errorMessage}`,
        );
      }
    } catch (error) {
      const axiosError = error as AxiosError;
      const responseData = axiosError.response?.data;
      let errorMessage = axiosError.message;

      if (responseData) {
        if (
          typeof responseData === 'object' &&
          'error_message' in responseData
        ) {
          errorMessage = (responseData as { error_message: string })
            .error_message;
        } else if (typeof responseData === 'string') {
          errorMessage = responseData;
        }
      }

      this.logger.error(
        `Error initiating Korba payment: ${errorMessage}`,
        axiosError.stack,
      );
      throw new InternalServerErrorException(
        `Failed to connect to Korba: ${errorMessage}`,
      );
    }
  }

  async getCollectionNetworks(): Promise<any[]> {
    const payload = {
      client_id: this.korbaConfig.clientId,
    };
    const message = this.sortAndFormatParams(payload);
    const hmacSignature = this.generateHmacSignature(message);

    this.logger.debug(`Korba Networks Payload: ${JSON.stringify(payload)}`);
    this.logger.debug(`Korba Networks Message (for HMAC): ${message}`);
    this.logger.debug(`Korba Networks HMAC Signature: ${hmacSignature}`);
    this.logger.debug(
      `Korba Networks Authorization Header: HMAC ${this.korbaConfig.clientKey}:${hmacSignature}`,
    );

    try {
      const response = await axios.post(
        `${this.korbaConfig.baseUrl}collection_network_options/`,
        payload,
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `HMAC ${this.korbaConfig.clientKey}:${hmacSignature}`,
          },
        },
      );
      this.logger.debug(
        `Korba Networks Response: ${JSON.stringify(response.data)}`,
      );
      return response.data.results || [];
    } catch (error) {
      const axiosError = error as AxiosError;
      const responseData = axiosError.response?.data;
      let errorMessage = axiosError.message;

      if (responseData) {
        if (
          typeof responseData === 'object' &&
          'error_message' in responseData
        ) {
          errorMessage = (responseData as { error_message: string })
            .error_message;
        } else if (typeof responseData === 'string') {
          errorMessage = responseData;
        }
      }

      this.logger.error(
        `Error fetching Korba collection networks: ${errorMessage}`,
        axiosError.stack,
      );
      throw new InternalServerErrorException(
        `Failed to fetch networks from Korba: ${errorMessage}`,
      );
    }
  }
}
