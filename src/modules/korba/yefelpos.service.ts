import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import axios from 'axios';
import { KorbaConfigService } from './yefelpos.config.service';

@Injectable()
export class YefelposService {
  private readonly logger = new Logger(YefelposService.name);

  constructor(private korbaConfig: KorbaConfigService) {}

  async initiatePayment(
    amount: number,
    momoNumber: string,
    networkValue: string,
    invoiceNumber: string,
  ): Promise<{
    success: boolean;
    message: string;
    transactionId: string;
    rawResponse?: any;
  }> {
    const endpointUrl = `${this.korbaConfig.yefelposBaseUrl}app_pay.php`;

    // Construct the URL with all the query parameters
    const params = {
      network: networkValue,
      momonumber: momoNumber,
      amount: amount.toFixed(2),
      company_id: String(this.korbaConfig.clientId),
      invoicenumber: invoiceNumber,
    };

    try {
      this.logger.debug(
        `Yefelpos payment initiation request: ${endpointUrl}?${new URLSearchParams(params).toString()}`,
      );

      const response = await axios.get(endpointUrl, { params });

      this.logger.debug(
        `Yefelpos payment initiation response: ${JSON.stringify(response.data)}`,
      );

      const responseData = response.data;
      if (responseData && responseData.success === true) {
        return {
          success: true,
          message: responseData.message,
          transactionId: responseData.transaction_id,
          rawResponse: responseData,
        };
      } else {
        const errorMessage =
          responseData?.message || 'Yefelpos payment initiation failed.';
        this.logger.error(`Yefelpos API indicated failure: ${errorMessage}`);
        throw new InternalServerErrorException(errorMessage);
      }
    } catch (error) {
      this.logger.error(`Error initiating Yefelpos payment: ${error.message}`);
      throw new InternalServerErrorException(
        'Failed to connect to Yefelpos or process payment.',
      );
    }
  }

  async confirmPayment(
    transactionId: string,
    networkValue: string,
    contact: string,
    amount: number,
    user: string,
    invoiceNumber: string,
    momoNumber: string,
    transacttIdd: string,
  ): Promise<{ success: boolean; message: string; rawResponse?: any }> {
    const endpointUrl = `${this.korbaConfig.yefelposBaseUrl}app_confirm_pay.php`;

    // Construct the URL with all the query parameters
    const params = {
      transaction_id: transactionId,
      network: networkValue,
      contact: contact,
      company_id: String(this.korbaConfig.clientId),
      amount: amount.toFixed(2),
      user: user,
      invoicenumber: invoiceNumber,
      momo: momoNumber,
      transactt_idd: transacttIdd,
    };

    try {
      const response = await axios.get(endpointUrl, { params });
      const responseData = response.data;

      if (responseData && responseData.success === true) {
        return {
          success: true,
          message: responseData.message,
          rawResponse: responseData,
        };
      } else {
        const errorMessage =
          responseData?.message || 'Yefelpos payment confirmation failed.';
        this.logger.error(`Yefelpos API indicated failure: ${errorMessage}`);
        throw new InternalServerErrorException(errorMessage);
      }
    } catch (error) {
      this.logger.error(`Error confirming Yefelpos payment: ${error.message}`);
      throw new InternalServerErrorException(
        'Failed to connect to Yefelpos to confirm payment.',
      );
    }
  }
}
