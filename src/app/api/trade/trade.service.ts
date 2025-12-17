import { Injectable, BadRequestException } from '@nestjs/common';
import { AppDataSource } from '../../../db/datasource';
import {
  TradeEntity,
  TradeSide,
  TradeStatus,
  TradeSymbol,
} from '../../../db/entities/trade.entity';
import { WalletEntity } from '../../../db/entities/wallet.entity';
import { AddTradeDto } from './trade.zod';

@Injectable()
export class TradeService {
  async addTrade(dto: AddTradeDto): Promise<TradeEntity> {
    const { user_id, symbol, price, quantity, side } = dto;

    const queryRunner = AppDataSource.createQueryRunner();
    await queryRunner.connect();

    try {
      await queryRunner.startTransaction();

      const trade = new TradeEntity();
      trade.userId = user_id;
      trade.symbol = symbol;
      trade.price = price;
      trade.quantity = quantity;
      trade.side = side;
      trade.status = TradeStatus.COMPLETED;
      trade.totalValue = price * quantity;
      trade.usdValue = trade.totalValue;

      // Find or create wallet entity using Active Record pattern
      // Use manager.findOne to ensure it's part of the transaction
      let wallet = await queryRunner.manager.findOne(WalletEntity, {
        where: { userId: user_id, symbol },
      });

      if (!wallet) {
        wallet = new WalletEntity();
        wallet.userId = user_id;
        wallet.symbol = symbol;
        wallet.quantity = 0;
        wallet.averageCost = 0;
      }

      // Update wallet quantity
      const realizedPnl = this.calculateRealizedPnl(
        side,
        price,
        quantity,
        wallet.averageCost,
      );
      this.updateWalletQuantityAndAverageCost(wallet, quantity, price, side);
      // Save using query runner manager for transaction
      trade.realizedPnL = realizedPnl;
      const savedTrade = await queryRunner.manager.save(trade);

      await queryRunner.manager.save(wallet);

      await queryRunner.commitTransaction();
      return savedTrade;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error instanceof Error
        ? new BadRequestException(error.message)
        : new BadRequestException('Failed to add trade');
    } finally {
      await queryRunner.release();
    }
  }

  async getPortfolio(user_id: number) {
    const wallets = await WalletEntity.find({ where: { userId: user_id } });
    const portfolio = wallets.map((wallet) => {
      const currentPrice = this.getCurrentPrice(wallet.symbol);
      const unrealizedPnl = Number(
        ((currentPrice - wallet.averageCost) * wallet.quantity).toFixed(2),
      );
      const data = {
        ...wallet,
        currentPrice,
        unrealizedPnl,
      };
      return data;
    });
    return portfolio;
  }

  async getPnl(user_id: number) {
    const tradeRepo = AppDataSource.getRepository(TradeEntity);
    const wallets = await WalletEntity.find({ where: { userId: user_id } });

    const realizedPnlBySymbol = await tradeRepo
      .createQueryBuilder('trade')
      .select('trade.symbol', 'symbol')
      .addSelect('SUM(trade.realized_pnl)', 'realized_pnl')
      .where('trade.user_id = :user_id', { user_id })
      .andWhere('trade.side = :side', { side: TradeSide.SELL })
      .groupBy('trade.symbol')
      .getRawMany<{ symbol: TradeSymbol; realized_pnl: number }>();

    const pnlBySymbol = wallets.map((wallet) => {
      const symbol = wallet.symbol;
      const currentPrice = this.getCurrentPrice(symbol);
      const realizedPnl =
        realizedPnlBySymbol.find((p) => p.symbol === symbol)?.realized_pnl || 0;
      const unrealizedPnl = Number(
        ((currentPrice - wallet.averageCost) * wallet.quantity).toFixed(2),
      );
      return {
        symbol,
        realizedPnl,
        unrealizedPnl,
        currentHolding: wallet.quantity,
        averageCost: wallet.averageCost,
        currentPrice,
      };
    });

    return pnlBySymbol;
  }

  private updateWalletQuantityAndAverageCost(
    wallet: WalletEntity,
    tradeQuantity: number,
    tradePrice: number,
    side: TradeSide,
  ): void {
    if (side === TradeSide.BUY) {
      const newAverageCost =
        (wallet.averageCost * wallet.quantity + tradePrice * tradeQuantity) /
        (wallet.quantity + tradeQuantity);
      wallet.quantity = Number(wallet.quantity) + tradeQuantity;
      wallet.averageCost = Number(newAverageCost.toFixed(2));
    } else {
      if (wallet.quantity < tradeQuantity) {
        throw new BadRequestException('Insufficient balance for sell order');
      }
      wallet.quantity = wallet.quantity - tradeQuantity;
    }
  }

  private calculateRealizedPnl(
    side: TradeSide,
    tradePrice: number,
    tradeQuantity: number,
    averageCost: number,
  ): number {
    if (side === TradeSide.BUY) {
      return 0;
    } else {
      return (tradePrice - averageCost) * tradeQuantity;
    }
  }

  private getCurrentPrice(symbol: TradeSymbol): number {
    const data = {
      [TradeSymbol.BTC]: 100000,
      [TradeSymbol.ETH]: 2000,
      [TradeSymbol.XRP]: 0.75,
    };
    return data[symbol] || 0;
  }
}
