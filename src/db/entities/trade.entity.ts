import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  BaseEntity,
} from 'typeorm';

export enum TradeSide {
  BUY = 'buy',
  SELL = 'sell',
}

export enum TradeStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum TradeSymbol {
  BTC = 'BTC',
  ETH = 'ETH',
  XRP = 'XRP',
}

@Entity('trades')
export class TradeEntity extends BaseEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer', name: 'user_id' })
  userId: number;

  @Column({ type: 'varchar', length: 31 })
  symbol: TradeSymbol;

  @Column({ type: 'decimal', precision: 18, scale: 8 })
  price: number;

  @Column({ type: 'decimal', precision: 18, scale: 8 })
  quantity: number;

  @Column({ type: 'varchar', length: 31 })
  side: TradeSide;

  @Column({ type: 'varchar', length: 31 })
  status: TradeStatus;

  @Column({ type: 'decimal', precision: 18, scale: 2, name: 'total_value' })
  totalValue: number;

  @Column({ type: 'decimal', precision: 18, scale: 2, name: 'usd_value' })
  usdValue: number;

  @Column({
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
    name: 'realized_pnl',
  })
  realizedPnL: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
