import { Router, Response } from 'express';
import { prisma } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { placeOrder, getMarketDepth, cancelOrder } from '../services/matchingEngine';

const router = Router();

// Place a new order
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { marketId, orderType, side, price, quantity } = req.body;

    if (!marketId || !orderType || !side || !price || !quantity) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    if (!['BUY', 'SELL'].includes(orderType)) {
      return res.status(400).json({ error: 'Invalid order type' });
    }

    if (!['YES', 'NO'].includes(side)) {
      return res.status(400).json({ error: 'Invalid side' });
    }

    // Verify market exists
    const market = await prisma.market.findUnique({
      where: { id: marketId },
    });

    if (!market) {
      return res.status(404).json({ error: 'Market not found' });
    }

    const result = await placeOrder(
      req.userId!,
      marketId,
      orderType,
      side,
      parseFloat(price),
      parseFloat(quantity)
    );

    res.status(201).json({ 
      order: result.order,
      trades: result.trades,
    });
  } catch (error: any) {
    console.error('Error placing order:', error);
    res.status(400).json({ error: error.message || 'Failed to place order' });
  }
});

// Get user's orders
router.get('/my-orders', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { status, marketId } = req.query;

    const where: any = { userId: req.userId };

    if (status && typeof status === 'string') {
      where.status = status;
    }

    if (marketId && typeof marketId === 'string') {
      where.marketId = marketId;
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        market: true,
        fills: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ orders });
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// Cancel an order
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const order = await prisma.order.findUnique({
      where: { id },
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (order.userId !== req.userId) {
      return res.status(403).json({ error: 'Not authorized to cancel this order' });
    }

    if (order.status === 'FILLED') {
      return res.status(400).json({ error: 'Cannot cancel a filled order' });
    }

    // Update order status
    await prisma.order.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });

    // Remove from in-memory order book
    cancelOrder(order.marketId, id);

    // Refund any remaining funds (for partially filled buy orders)
    const remainingQty = order.quantity - order.filledQty;
    if (remainingQty > 0 && order.orderType === 'BUY') {
      const refundAmount = remainingQty * order.price;
      await prisma.balance.update({
        where: { userId: order.userId },
        data: { usdcAmount: { increment: refundAmount } },
      });
    }

    res.json({ message: 'Order cancelled successfully' });
  } catch (error) {
    console.error('Error cancelling order:', error);
    res.status(500).json({ error: 'Failed to cancel order' });
  }
});

// Get order book for a market
router.get('/book/:marketId', async (req: Request, res: Response) => {
  try {
    const { marketId } = req.params;
    const { levels } = req.query;

    const depth = getMarketDepth(marketId, levels ? parseInt(levels as string) : 10);

    res.json({ orderBook: depth });
  } catch (error) {
    console.error('Error fetching order book:', error);
    res.status(500).json({ error: 'Failed to fetch order book' });
  }
});

export default router;
