import { z } from 'zod';
import { TradeSide, TradeSymbol } from '../../../db/entities/trade.entity';

export const AddTradeSchema = z.object({
  user_id: z.coerce.number().int().positive().default(101),
  symbol: z.nativeEnum(TradeSymbol),
  price: z.number().positive(),
  quantity: z.number().positive(),
  side: z.nativeEnum(TradeSide),
});

export type AddTradeDto = z.infer<typeof AddTradeSchema>;
