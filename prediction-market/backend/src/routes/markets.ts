import { Router, Request, Response } from 'express';
import { prisma } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

// Get all markets
router.get('/', async (req: Request, res: Response) => {
  try {
    const { category, resolved } = req.query;
    
    const where: any = {};
    
    if (category && typeof category === 'string') {
      where.category = category;
    }
    
    if (resolved !== undefined) {
      where.isResolved = resolved === 'true';
    }

    const markets = await prisma.market.findMany({
      where,
      include: {
        _count: {
          select: { orders: true, trades: true }
        }
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ markets });
  } catch (error) {
    console.error('Error fetching markets:', error);
    res.status(500).json({ error: 'Failed to fetch markets' });
  }
});

// Get single market
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const market = await prisma.market.findUnique({
      where: { id },
      include: {
        trades: {
          take: 50,
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!market) {
      return res.status(404).json({ error: 'Market not found' });
    }

    res.json({ market });
  } catch (error) {
    console.error('Error fetching market:', error);
    res.status(500).json({ error: 'Failed to fetch market' });
  }
});

// Create a new market (admin only in production)
router.post('/', async (req: Request, res: Response) => {
  try {
    const { question, description, resolutionDate, category, imageUrl } = req.body;

    if (!question || !resolutionDate) {
      return res.status(400).json({ error: 'Question and resolution date are required' });
    }

    const market = await prisma.market.create({
      data: {
        question,
        description,
        resolutionDate: new Date(resolutionDate),
        category,
        imageUrl,
      },
    });

    res.status(201).json({ market });
  } catch (error) {
    console.error('Error creating market:', error);
    res.status(500).json({ error: 'Failed to create market' });
  }
});

export default router;
