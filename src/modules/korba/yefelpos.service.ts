// src/modules/korba/yefelpos.service.ts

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

  /**
   * Initiates a Mobile Money payment via the Yefelpos API.
   * @param payload The payment details including transaction_id, customer_number, amount, and mobile_network.
   * @returns An object containing the status of the payment initiation and any relevant response data.
   */
  async initiateMomoPayment(payload: {
    transaction_id: string;
    customer_number: string;
    amount: number;
    mobile_network: string;
    channel: string;
  }): Promise<{
    status: string;
    message: string;
    korba_transaction_id: string;
  }> {
    const endpointUrl = `${this.korbaConfig.yefelposBaseUrl}/app_pay.php`;

    const params = {
      network: payload.mobile_network,
      momonumber: payload.customer_number,
      amount: payload.amount.toFixed(2),
      company_id: String(this.korbaConfig.clientId),
      invoicenumber: payload.transaction_id,
    };

    try {
      this.logger.debug(
        `Yefelpos payment initiation request: ${endpointUrl}?${new URLSearchParams(
          params,
        ).toString()}`,
      );

      const response = await axios.get(endpointUrl, { params });

      // The API returns a raw string like "success*YF84608705148707-25\n"
      // We need to handle this string instead of expecting a JSON object.
      const responseData = response.data;
      this.logger.debug(
        `Yefelpos payment initiation response: ${JSON.stringify(responseData)}`,
      );

      // We expect a string formatted as "status*transactionId"
      if (typeof responseData === 'string' && responseData.includes('*')) {
        const [status, korbaTransactionId] = responseData.trim().split('*');

        if (status === 'success') {
          return {
            status: 'success',
            message: 'Payment initiation successful.',
            korba_transaction_id: korbaTransactionId,
          };
        } else {
          // If status is not 'success', it's a failure
          const errorMessage = `Yefelpos payment initiation failed. Status: ${status}`;
          this.logger.error(`Yefelpos API indicated failure: ${errorMessage}`);
          throw new InternalServerErrorException(errorMessage);
        }
      } else {
        // Handle unexpected response format
        const errorMessage =
          'Yefelpos API returned an unexpected response format.';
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
}
