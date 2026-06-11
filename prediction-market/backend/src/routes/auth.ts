import { Router, Request, Response } from 'express';
import { SiweMessage } from 'siwe';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/database';
import { config } from '../config';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

// Generate a nonce for the user to sign
router.get('/nonce', async (req: Request, res: Response) => {
  try {
    const { address } = req.query;
    
    if (!address || typeof address !== 'string') {
      return res.status(400).json({ error: 'Wallet address required' });
    }

    // Validate Ethereum address format
    if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
      return res.status(400).json({ error: 'Invalid wallet address format' });
    }

    // Find or create user
    let user = await prisma.user.findUnique({
      where: { walletAddress: address.toLowerCase() },
    });

    if (!user) {
      user = await prisma.user.create({
        data: { 
          walletAddress: address.toLowerCase(),
          nonce: crypto.randomUUID(),
        },
      });

      // Create balance record for the user
      await prisma.balance.create({
        data: { userId: user.id },
      });
    } else {
      // Update nonce for existing user
      user = await prisma.user.update({
        where: { id: user.id },
        data: { nonce: crypto.randomUUID() },
      });
    }

    res.json({ nonce: user.nonce });
  } catch (error) {
    console.error('Error generating nonce:', error);
    res.status(500).json({ error: 'Failed to generate nonce' });
  }
});

// Verify the signed message and return JWT
router.post('/verify', async (req: Request, res: Response) => {
  try {
    const { message, signature } = req.body;

    if (!message || !signature) {
      return res.status(400).json({ error: 'Message and signature required' });
    }

    const siweMessage = new SiweMessage(message);
    const fields = await siweMessage.validate(signature);

    // Find user by wallet address
    const user = await prisma.user.findUnique({
      where: { walletAddress: fields.address.toLowerCase() },
    });

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    // Verify nonce matches
    if (user.nonce !== siweMessage.nonce) {
      return res.status(401).json({ error: 'Invalid nonce' });
    }

    // Clear nonce after successful authentication
    await prisma.user.update({
      where: { id: user.id },
      data: { nonce: null },
    });

    // Generate JWT
    const token = jwt.sign(
      { userId: user.id, walletAddress: user.walletAddress },
      config.jwtSecret,
      { expiresIn: '24h' }
    );

    res.json({ 
      token, 
      user: {
        id: user.id,
        walletAddress: user.walletAddress,
      }
    });
  } catch (error) {
    console.error('Error verifying signature:', error);
    res.status(401).json({ error: 'Invalid signature' });
  }
});

// Get current user info
router.get('/me', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      include: {
        balances: true,
      },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user });
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

export default router;
