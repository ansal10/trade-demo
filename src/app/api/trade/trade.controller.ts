import { Controller, Post, Get, Body, UsePipes } from '@nestjs/common';
import { TradeService } from './trade.service';
import { AddTradeSchema, type AddTradeDto } from './trade.zod';
import { ZodValidationPipe } from '../../pipes/zod-validation.pipe';

const USER_ID = 101;

@Controller('trade')
export class TradeController {
  constructor(private readonly tradeService: TradeService) {}

  @Post()
  @UsePipes(new ZodValidationPipe(AddTradeSchema))
  async addTrade(@Body() dto: AddTradeDto) {
    const trade = await this.tradeService.addTrade(dto);
    return {
      success: true,
      data: trade,
    };
  }

  @Get('portfolio')
  async getPortfolio() {
    const portfolio = await this.tradeService.getPortfolio(USER_ID);
    return {
      success: true,
      data: portfolio,
    };
  }

  @Get('pnl')
  async getPnl() {
    const pnl = await this.tradeService.getPnl(USER_ID);
    return {
      success: true,
      data: pnl,
    };
  }
}
