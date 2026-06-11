# Prediction Market Backend

Production-grade backend for a decentralized prediction market using Node.js, Express, TypeScript, Prisma ORM, and SIWE authentication.

## Features

- 🔐 **Wallet Authentication**: Sign-In with Ethereum (SIWE) for secure wallet-based auth
- 📊 **Order Matching Engine**: In-memory Central Limit Order Book (CLOB) for instant trades
- 💰 **Balance Management**: Track USDC balances and YES/NO shares per user
- 🗄️ **Database**: PostgreSQL with Prisma ORM for type-safe data access
- 🚀 **RESTful API**: Clean, well-documented endpoints

## Tech Stack

| Component | Technology |
|-----------|------------|
| Runtime | Node.js + TypeScript |
| Framework | Express.js |
| Database | PostgreSQL (NeonDB) |
| ORM | Prisma |
| Auth | SIWE + JWT |
| Blockchain | Viem (for on-chain integration) |

## Getting Started

### Prerequisites

- Node.js 18+ 
- PostgreSQL database (e.g., NeonDB)
- npm or yarn

### Installation

1. Clone the repository and navigate to the backend folder:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Copy the environment file and configure:
```bash
cp .env.example .env
```

4. Update `.env` with your database URL and JWT secret:
```env
DATABASE_URL="postgresql://..."
JWT_SECRET="your-secret-key"
```

5. Generate Prisma client:
```bash
npm run prisma:generate
```

6. Run database migrations:
```bash
npm run prisma:migrate
```

7. Start the development server:
```bash
npm run dev
```

The API will be available at `http://localhost:3001`

## API Endpoints

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/auth/nonce?address=0x...` | Get nonce for signing |
| POST | `/api/auth/verify` | Verify signature and get JWT |
| GET | `/api/auth/me` | Get current user info |

### Markets

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/markets` | List all markets |
| GET | `/api/markets/:id` | Get single market |
| POST | `/api/markets` | Create new market |

### Orders

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/orders` | Place new order (auth required) |
| GET | `/api/orders/my-orders` | Get user's orders (auth required) |
| DELETE | `/api/orders/:id` | Cancel order (auth required) |
| GET | `/api/orders/book/:marketId` | Get order book depth |

## Example Usage

### 1. Authenticate with Wallet

```javascript
// Step 1: Get nonce
const { nonce } = await fetch('/api/auth/nonce?address=0xYourAddress').then(r => r.json());

// Step 2: Sign message with wallet (using viem/wagmi)
const message = createSiweMessage({ address, chainId, nonce });
const signature = await signer.signMessage({ message });

// Step 3: Verify and get JWT
const { token } = await fetch('/api/auth/verify', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ message, signature })
}).then(r => r.json());
```

### 2. Place an Order

```javascript
const response = await fetch('/api/orders', {
  method: 'POST',
  headers: { 
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  },
  body: JSON.stringify({
    marketId: 'market-uuid',
    orderType: 'BUY',
    side: 'YES',
    price: 0.65,
    quantity: 100
  })
});
```

## Database Schema

The application uses the following main entities:

- **User**: Wallet address and authentication data
- **Market**: Prediction market questions and outcomes
- **Balance**: User's USDC and share balances
- **Order**: Buy/sell orders in the order book
- **Trade**: Executed trades between users
- **Deposit**: On-chain deposit records

## Production Considerations

- ✅ Use environment variables for all secrets
- ✅ Enable HTTPS in production
- ✅ Rate limit authentication endpoints
- ✅ Monitor order book memory usage
- ✅ Implement Redis for distributed order books
- ✅ Add WebSocket support for real-time updates
- ✅ Set up proper logging and monitoring

## License

MIT
