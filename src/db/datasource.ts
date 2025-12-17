import { DataSource } from 'typeorm';
import { TradeEntity } from './entities/trade.entity';
import { WalletEntity } from './entities/wallet.entity';

export const AppDataSource = new DataSource({
  type: 'better-sqlite3',
  database: 'tradefox.db',
  entities: [TradeEntity, WalletEntity],
  synchronize: true, // Set to false in production and use migrations instead
  logging: false,
});

export const initializeDataSource = async () => {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize()
      .then(() => {
        console.log('AppDataSource initialized');
      })
      .catch((err) => {
        console.error('AppDataSource initialization failed', err);
      });
  }
};
