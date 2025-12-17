# TradeFox

A NestJS trading application for managing cryptocurrency trades, portfolios, and PnL calculations.

## Running with Docker

### Start the Application

```bash
docker-compose up app --build
```

Application runs on `http://localhost:3000`

### Stop the Application

```bash
docker-compose down
```

## Testing with Docker

```bash
 docker-compose up test --build
```

## API Endpoints

Base URL: `http://localhost:3000`

### POST http://localhost:3000/trade

Add a buy or sell trade.

**Request:**

```json
{
  "symbol": "BTC",
  "price": 100000,
  "quantity": 0.5,
  "side": "buy"
}
```

**Symbols:** `BTC`, `ETH`, `XRP`  
**Side:** `buy` or `sell`

### GET http://localhost:3000/trade/portfolio

Get all wallet holdings for the user.

### GET http://localhost:3000/trade/pnl

Get realized and unrealized PnL for all holdings.

## Data Models

**Trade:** id, userId, symbol, price, quantity, side, status, totalValue, usdValue, realizedPnL

**Wallet:** id, userId, symbol, quantity, averageCost

## Supported Symbols

- BTC (Bitcoin) - $100,000
- ETH (Ethereum) - $2,000
- XRP (Ripple) - $0.75

## Code Flow

**Controller** (`trade.controller.ts`): Handles HTTP requests, validates input via Zod, delegates to service.

**Zod Schema** (`trade.zod.ts`): Validates request body (user_id, symbol, price, quantity, side).

**Service** (`trade.service.ts`): Business logic - creates trades, updates wallets, calculates PnL using transactions.

**Tests** (`trade.service.spec.ts`): Unit tests for trade operations, PnL calculations, and edge cases.

## Key Logic

### Average Cost Calculation

For **BUY** trades, average cost is calculated using weighted average:

```
newAverageCost = (oldAverageCost × oldQuantity + newPrice × newQuantity) / (oldQuantity + newQuantity)
```

### Realized PnL

Calculated only for **SELL** trades:

```
realizedPnL = (sellPrice - averageCost) × quantity
```

### Unrealized PnL

Calculated for current holdings:

```
unrealizedPnL = (currentPrice - averageCost) × currentHolding
```
