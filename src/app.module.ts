import { Module } from '@nestjs/common';
import { initializeDataSource } from './db/datasource';
import { TradeController } from './app/api/trade/trade.controller';
import { TradeService } from './app/api/trade/trade.service';

@Module({
  imports: [],
  controllers: [TradeController],
  providers: [TradeService],
})
export class AppModule {
  async onModuleInit() {
    await initializeDataSource();
  }
}
