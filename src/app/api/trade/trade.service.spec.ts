import { Test, TestingModule } from '@nestjs/testing';
import { TradeService } from './trade.service';
import { AppDataSource } from '../../../db/datasource';
import {
  TradeEntity,
  TradeSide,
  TradeSymbol,
} from '../../../db/entities/trade.entity';
import { WalletEntity } from '../../../db/entities/wallet.entity';
import * as fs from 'fs';
import { Not, IsNull } from 'typeorm';

// Ensure NODE_ENV is set to test
process.env.NODE_ENV = 'test';

describe('TradeService - PnL Tests', () => {
  let service: TradeService;
  let testUserId: number;
  let testDbPath: string;

  beforeAll(async () => {
    // Initialize the AppDataSource (it will use tradefox-test.db when NODE_ENV is test)
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }

    // Get the test database path
    testDbPath = AppDataSource.options.database as string;

    const module: TestingModule = await Test.createTestingModule({
      providers: [TradeService],
    }).compile();

    service = module.get<TradeService>(TradeService);
    testUserId = 999; // Use a unique test user ID
  });

  afterAll(async () => {
    // Clean up test database - delete all data
    if (AppDataSource.isInitialized) {
      // Delete all records
      await TradeEntity.delete({ id: Not(IsNull()) });
      await WalletEntity.delete({ id: Not(IsNull()) });

      // Destroy the connection
      await AppDataSource.destroy();
    }

    // Remove the test database file
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  beforeEach(async () => {
    // Clean up before each test
    await TradeEntity.delete({ userId: testUserId });
    await WalletEntity.delete({ userId: testUserId });
  });

  describe('PnL Calculations', () => {
    it('should calculate zero realized PnL for buy trades', async () => {
      // Buy 10 BTC at $50,000
      const trade1 = await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 50000,
        quantity: 10,
        side: TradeSide.BUY,
      });

      expect(trade1.realizedPnL).toBe(0);

      // Buy 5 more BTC at $60,000
      const trade2 = await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 60000,
        quantity: 5,
        side: TradeSide.BUY,
      });

      expect(trade2.realizedPnL).toBe(0);
    });

    it('should calculate realized PnL correctly for sell trades', async () => {
      // Buy 10 BTC at $50,000 (average cost = $50,000)
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 50000,
        quantity: 10,
        side: TradeSide.BUY,
      });

      // Sell 5 BTC at $60,000
      // Realized PnL = (60,000 - 50,000) * 5 = $50,000
      const sellTrade = await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 60000,
        quantity: 5,
        side: TradeSide.SELL,
      });

      expect(sellTrade.realizedPnL).toBe(50000);
    });

    it('should calculate average cost correctly with multiple buys', async () => {
      // Buy 10 BTC at $50,000
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 50000,
        quantity: 10,
        side: TradeSide.BUY,
      });

      // Buy 5 BTC at $60,000
      // Average cost = (10 * 50,000 + 5 * 60,000) / 15 = $53,333.33
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 60000,
        quantity: 5,
        side: TradeSide.BUY,
      });

      const wallet = await WalletEntity.findOne({
        where: { userId: testUserId, symbol: TradeSymbol.BTC },
      });

      expect(wallet).toBeDefined();
      expect(wallet).not.toBeNull();
      if (wallet) {
        expect(wallet.quantity).toBe(15);
        expect(Number(wallet.averageCost)).toBeCloseTo(53333.33, 2);
      }
    });

    it('should calculate realized PnL based on average cost after multiple buys', async () => {
      // Buy 10 BTC at $50,000
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 50000,
        quantity: 10,
        side: TradeSide.BUY,
      });

      // Buy 5 BTC at $60,000
      // Average cost = (10 * 50,000 + 5 * 60,000) / 15 = $53,333.33
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 60000,
        quantity: 5,
        side: TradeSide.BUY,
      });

      // Sell 8 BTC at $70,000
      // Realized PnL = (70,000 - 53,333.33) * 8 = $133,333.36
      const sellTrade = await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 70000,
        quantity: 8,
        side: TradeSide.SELL,
      });

      expect(sellTrade.realizedPnL).toBeCloseTo(133333.36, 2);
    });

    it('should calculate unrealized PnL correctly', async () => {
      // Buy 10 BTC at $50,000
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 50000,
        quantity: 10,
        side: TradeSide.BUY,
      });

      // Current price is $100,000 (from getCurrentPrice)
      // Unrealized PnL = (100,000 - 50,000) * 10 = $500,000
      const pnl = await service.getPnl(testUserId);

      const btcPnl = pnl.find((p) => p.symbol === TradeSymbol.BTC);
      expect(btcPnl).toBeDefined();
      expect(btcPnl).not.toBeUndefined();
      if (btcPnl) {
        expect(btcPnl.realizedPnl).toBe(0);
        expect(btcPnl.unrealizedPnl).toBe(500000);
        expect(btcPnl.currentHolding).toBe(10);
        expect(btcPnl.averageCost).toBe(50000);
        expect(btcPnl.currentPrice).toBe(100000);
      }
    });

    it('should calculate both realized and unrealized PnL', async () => {
      // Buy 10 BTC at $50,000
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 50000,
        quantity: 10,
        side: TradeSide.BUY,
      });

      // Sell 4 BTC at $60,000
      // Realized PnL = (60,000 - 50,000) * 4 = $40,000
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 60000,
        quantity: 4,
        side: TradeSide.SELL,
      });

      // Remaining: 6 BTC at average cost $50,000
      // Current price: $100,000
      // Unrealized PnL = (100,000 - 50,000) * 6 = $300,000
      const pnl = await service.getPnl(testUserId);

      const btcPnl = pnl.find((p) => p.symbol === TradeSymbol.BTC);
      expect(btcPnl).toBeDefined();
      expect(btcPnl).not.toBeUndefined();
      if (btcPnl) {
        expect(btcPnl.realizedPnl).toBe(40000);
        expect(btcPnl.unrealizedPnl).toBe(300000);
        expect(btcPnl.currentHolding).toBe(6);
      }
    });

    it('should handle multiple symbols with different PnL', async () => {
      // BTC trades
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 50000,
        quantity: 5,
        side: TradeSide.BUY,
      });
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 60000,
        quantity: 2,
        side: TradeSide.SELL,
      });

      // ETH trades
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.ETH,
        price: 2000,
        quantity: 20,
        side: TradeSide.BUY,
      });
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.ETH,
        price: 2500,
        quantity: 10,
        side: TradeSide.SELL,
      });

      const pnl = await service.getPnl(testUserId);

      const btcPnl = pnl.find((p) => p.symbol === TradeSymbol.BTC);
      const ethPnl = pnl.find((p) => p.symbol === TradeSymbol.ETH);

      // BTC: Sold 2 at $60k, bought at $50k, realized = $20k
      expect(btcPnl).toBeDefined();
      if (btcPnl) {
        expect(btcPnl.realizedPnl).toBe(20000);
        expect(btcPnl.currentHolding).toBe(3);
      }

      // ETH: Sold 10 at $2.5k, bought at $2k, realized = $5k
      expect(ethPnl).toBeDefined();
      if (ethPnl) {
        expect(ethPnl.realizedPnl).toBe(5000);
        expect(ethPnl.currentHolding).toBe(10);
      }
    });

    it('should handle loss scenario (selling below average cost)', async () => {
      // Buy 10 BTC at $50,000
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 50000,
        quantity: 10,
        side: TradeSide.BUY,
      });

      // Sell 5 BTC at $40,000 (loss)
      // Realized PnL = (40,000 - 50,000) * 5 = -$50,000
      const sellTrade = await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 40000,
        quantity: 5,
        side: TradeSide.SELL,
      });

      expect(sellTrade.realizedPnL).toBe(-50000);
    });

    it('should calculate PnL correctly with complex trading sequence', async () => {
      // Sequence: Buy -> Buy -> Sell -> Buy -> Sell

      // Buy 10 BTC at $50,000
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 50000,
        quantity: 10,
        side: TradeSide.BUY,
      });

      // Buy 5 BTC at $60,000
      // Average cost = (10 * 50k + 5 * 60k) / 15 = $53,333.33
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 60000,
        quantity: 5,
        side: TradeSide.BUY,
      });

      // Sell 8 BTC at $70,000
      // Realized PnL = (70k - 53,333.33) * 8 = $133,333.36
      const sell1 = await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 70000,
        quantity: 8,
        side: TradeSide.SELL,
      });
      expect(sell1.realizedPnL).toBeCloseTo(133333.36, 2);

      // Remaining: 7 BTC at $53,333.33
      // Buy 3 BTC at $65,000
      // New average = (7 * 53,333.33 + 3 * 65k) / 10 = $56,833.33
      await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 65000,
        quantity: 3,
        side: TradeSide.BUY,
      });

      // Sell 5 BTC at $75,000
      // Realized PnL = (75k - 56,833.33) * 5 = $90,833.35
      const sell2 = await service.addTrade({
        user_id: testUserId,
        symbol: TradeSymbol.BTC,
        price: 75000,
        quantity: 5,
        side: TradeSide.SELL,
      });
      expect(sell2.realizedPnL).toBeCloseTo(90833.35, 2);

      // Check total realized PnL
      const pnl = await service.getPnl(testUserId);
      const btcPnl = pnl.find((p) => p.symbol === TradeSymbol.BTC);

      // Total realized = 133,333.36 + 90,833.35 = 224,166.71
      expect(btcPnl).toBeDefined();
      if (btcPnl) {
        expect(btcPnl.realizedPnl).toBeCloseTo(224166.71, 2);
        expect(btcPnl.currentHolding).toBe(5); // 10 + 5 - 8 + 3 - 5 = 5
      }
    });
  });
});
