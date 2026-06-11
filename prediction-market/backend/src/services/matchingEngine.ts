import { prisma } from '../config/database';

export interface Order {
  id: string;
  userId: string;
  marketId: string;
  orderType: 'BUY' | 'SELL';
  side: 'YES' | 'NO';
  price: number;
  quantity: number;
  filledQty: number;
  status: 'PENDING' | 'FILLED' | 'PARTIALLY_FILLED' | 'CANCELLED';
}

interface OrderBook {
  bids: Order[]; // Buy orders (highest to lowest)
  asks: Order[]; // Sell orders (lowest to highest)
}

// In-memory order books per market
const orderBooks: Map<string, OrderBook> = new Map();

export function getOrderBook(marketId: string): OrderBook {
  if (!orderBooks.has(marketId)) {
    orderBooks.set(marketId, { bids: [], asks: [] });
  }
  return orderBooks.get(marketId)!;
}

export async function placeOrder(
  userId: string,
  marketId: string,
  orderType: 'BUY' | 'SELL',
  side: 'YES' | 'NO',
  price: number,
  quantity: number
): Promise<{ order: Order; trades: any[] }> {
  // Validate price range (0.00 - 1.00)
  if (price < 0 || price > 1) {
    throw new Error('Price must be between 0 and 1');
  }

  // Validate quantity
  if (quantity <= 0) {
    throw new Error('Quantity must be positive');
  }

  // Check user balance
  const balance = await prisma.balance.findUnique({
    where: { userId },
  });

  if (!balance) {
    throw new Error('User balance not found');
  }

  // Calculate required funds
  const requiredFunds = orderType === 'BUY' ? price * quantity : 0;
  
  if (orderType === 'BUY' && balance.usdcAmount < requiredFunds) {
    throw new Error('Insufficient USDC balance');
  }

  // Create the order in database
  const order = await prisma.order.create({
    data: {
      userId,
      marketId,
      orderType,
      side,
      price,
      quantity,
      filledQty: 0,
      status: 'PENDING',
    },
  });

  // Add to order book
  const orderBook = getOrderBook(marketId);
  if (orderType === 'BUY') {
    orderBook.bids.push(order as Order);
    orderBook.bids.sort((a, b) => b.price - a.price); // Highest bid first
  } else {
    orderBook.asks.push(order as Order);
    orderBook.asks.sort((a, b) => a.price - b.price); // Lowest ask first
  }

  // Try to match the order
  const trades = await matchOrder(order as Order, orderBook, userId);

  return { order: order as Order, trades };
}

async function matchOrder(
  incomingOrder: Order,
  orderBook: OrderBook,
  userId: string
): Promise<any[]> {
  const trades: any[] = [];
  let remainingQty = incomingOrder.quantity - incomingOrder.filledQty;

  if (incomingOrder.orderType === 'BUY') {
    // Match against asks (sell orders)
    while (remainingQty > 0 && orderBook.asks.length > 0) {
      const bestAsk = orderBook.asks[0];
      
      // No match if incoming bid is lower than best ask
      if (incomingOrder.price < bestAsk.price) {
        break;
      }

      const matchQty = Math.min(remainingQty, bestAsk.quantity - bestAsk.filledQty);
      const tradePrice = bestAsk.price; // Price taker gets the maker's price

      // Execute trade
      await executeTrade(
        incomingOrder,
        bestAsk,
        matchQty,
        tradePrice,
        incomingOrder.side
      );

      trades.push({
        price: tradePrice,
        quantity: matchQty,
        side: incomingOrder.side,
      });

      remainingQty -= matchQty;
      incomingOrder.filledQty += matchQty;

      // Remove fully filled ask from order book
      if (bestAsk.filledQty >= bestAsk.quantity) {
        orderBook.asks.shift();
      }
    }

    // Update remaining bids in order book if partially filled
    if (remainingQty > 0) {
      // Update incoming order in the bids array
      const index = orderBook.bids.findIndex(o => o.id === incomingOrder.id);
      if (index !== -1) {
        orderBook.bids[index] = incomingOrder;
      }
    }
  } else {
    // Match against bids (buy orders)
    while (remainingQty > 0 && orderBook.bids.length > 0) {
      const bestBid = orderBook.bids[0];
      
      // No match if incoming ask is higher than best bid
      if (incomingOrder.price > bestBid.price) {
        break;
      }

      const matchQty = Math.min(remainingQty, bestBid.quantity - bestBid.filledQty);
      const tradePrice = bestBid.price; // Price taker gets the maker's price

      // Execute trade
      await executeTrade(
        bestBid,
        incomingOrder,
        matchQty,
        tradePrice,
        incomingOrder.side
      );

      trades.push({
        price: tradePrice,
        quantity: matchQty,
        side: incomingOrder.side,
      });

      remainingQty -= matchQty;
      incomingOrder.filledQty += matchQty;

      // Remove fully filled bid from order book
      if (bestBid.filledQty >= bestBid.quantity) {
        orderBook.bids.shift();
      }
    }

    // Update remaining asks in order book if partially filled
    if (remainingQty > 0) {
      const index = orderBook.asks.findIndex(o => o.id === incomingOrder.id);
      if (index !== -1) {
        orderBook.asks[index] = incomingOrder;
      }
    }
  }

  // Update order status
  let status: Order['status'] = 'PENDING';
  if (incomingOrder.filledQty >= incomingOrder.quantity) {
    status = 'FILLED';
  } else if (incomingOrder.filledQty > 0) {
    status = 'PARTIALLY_FILLED';
  }

  await prisma.order.update({
    where: { id: incomingOrder.id },
    data: { filledQty: incomingOrder.filledQty, status },
  });

  return trades;
}

async function executeTrade(
  buyOrder: Order,
  sellOrder: Order,
  quantity: number,
  price: number,
  side: 'YES' | 'NO'
): Promise<void> {
  const totalCost = price * quantity;

  // Update buyer's balance
  await prisma.balance.update({
    where: { userId: buyOrder.userId },
    data: {
      usdcAmount: { decrement: totalCost },
      [side.toLowerCase() + 'Shares']: { increment: quantity },
    },
  });

  // Update seller's balance
  await prisma.balance.update({
    where: { userId: sellOrder.userId },
    data: {
      usdcAmount: { increment: totalCost },
      [side.toLowerCase() + 'Shares']: { decrement: quantity },
    },
  });

  // Record the trade
  await prisma.trade.create({
    data: {
      marketId: buyOrder.marketId,
      buyerId: buyOrder.userId,
      sellerId: sellOrder.userId,
      price,
      quantity,
      side,
    },
  });

  // Update filled quantities
  await prisma.order.update({
    where: { id: buyOrder.id },
    data: { filledQty: { increment: quantity } },
  });

  await prisma.order.update({
    where: { id: sellOrder.id },
    data: { filledQty: { increment: quantity } },
  });

  // Create fill records
  await prisma.fill.create({
    data: {
      orderId: buyOrder.id,
      tradeId: (await prisma.trade.findFirst({ 
        orderBy: { createdAt: 'desc' } 
      }))!.id,
      price,
      quantity,
    },
  });

  await prisma.fill.create({
    data: {
      orderId: sellOrder.id,
      tradeId: (await prisma.trade.findFirst({ 
        orderBy: { createdAt: 'desc' } 
      }))!.id,
      price,
      quantity,
    },
  });
}

export function cancelOrder(marketId: string, orderId: string): void {
  const orderBook = getOrderBook(marketId);
  
  // Remove from bids
  const bidIndex = orderBook.bids.findIndex(o => o.id === orderId);
  if (bidIndex !== -1) {
    orderBook.bids.splice(bidIndex, 1);
    return;
  }

  // Remove from asks
  const askIndex = orderBook.asks.findIndex(o => o.id === orderId);
  if (askIndex !== -1) {
    orderBook.asks.splice(askIndex, 1);
  }
}

export function getMarketDepth(marketId: string, levels: number = 10) {
  const orderBook = getOrderBook(marketId);
  
  // Aggregate bids by price
  const bidLevels: Map<number, number> = new Map();
  for (const bid of orderBook.bids) {
    const remaining = bid.quantity - bid.filledQty;
    if (remaining > 0) {
      bidLevels.set(bid.price, (bidLevels.get(bid.price) || 0) + remaining);
    }
  }

  // Aggregate asks by price
  const askLevels: Map<number, number> = new Map();
  for (const ask of orderBook.asks) {
    const remaining = ask.quantity - ask.filledQty;
    if (remaining > 0) {
      askLevels.set(ask.price, (askLevels.get(ask.price) || 0) + remaining);
    }
  }

  // Sort and take top levels
  const sortedBids = Array.from(bidLevels.entries())
    .sort((a, b) => b[0] - a[0])
    .slice(0, levels)
    .map(([price, quantity]) => ({ price, quantity }));

  const sortedAsks = Array.from(askLevels.entries())
    .sort((a, b) => a[0] - b[0])
    .slice(0, levels)
    .map(([price, quantity]) => ({ price, quantity }));

  return { bids: sortedBids, asks: sortedAsks };
}
