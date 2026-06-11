# Prediction Market - Full Stack Web3 Application

A production-grade decentralized prediction market platform built with modern Web3 technologies. Users can create markets, trade shares on outcomes, and resolve predictions using blockchain technology.

## 🏗️ Architecture Overview

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Frontend      │────▶│   Backend API    │────▶│   NeonDB        │
│   (Next.js)     │◀────│   (Express)      │◀────│   (Postgres)    │
│   + RainbowKit  │     │   + SIWE Auth    │     │   + Prisma      │
└─────────────────┘     └──────────────────┘     └─────────────────┘
         │                       │                        │
         │                       ▼                        │
         │              ┌──────────────────┐             │
         │              │ Matching Engine  │             │
         │              │ (In-memory CLOB) │             │
         │              └──────────────────┘             │
         │                       │                        │
         ▼                       ▼                        ▼
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   MetaMask      │     │   Smart Contract │     │   Indexer       │
│   (Wallet)      │◀────│   (Solidity)     │◀────│   (Viem)        │
└─────────────────┘     │   Polygon Amoy   │     └─────────────────┘
                        └──────────────────┘
```

## 🛠️ Tech Stack

### Frontend (Coming Soon)
- **Framework**: Next.js 14+ with React
- **Styling**: Tailwind CSS
- **Web3**: Wagmi + Viem + RainbowKit
- **State**: Zustand or React Query

### Backend ✅
- **Runtime**: Node.js + TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL (NeonDB)
- **ORM**: Prisma
- **Authentication**: SIWE (Sign-In with Ethereum) + JWT
- **Matching Engine**: In-memory Central Limit Order Book

### Smart Contracts (Coming Soon)
- **Language**: Solidity
- **Framework**: Foundry
- **Network**: Polygon Amoy Testnet
- **Token**: USDC (ERC-20) + Shares (ERC-1155)

### Infrastructure
- **Database Hosting**: NeonDB (Serverless Postgres)
- **Blockchain**: Polygon Amoy Testnet
- **Oracle**: UMA Optimistic Oracle (planned)

## 📁 Project Structure

```
prediction-market/
├── backend/                 # Node.js + Express API
│   ├── src/
│   │   ├── config/         # Configuration & database
│   │   ├── middleware/     # Auth middleware
│   │   ├── routes/         # API endpoints
│   │   ├── services/       # Business logic (matching engine)
│   │   └── index.ts        # Entry point
│   ├── prisma/
│   │   └── schema.prisma   # Database schema
│   ├── package.json
│   └── README.md
├── frontend/               # Next.js application (TBD)
├── contracts/              # Solidity smart contracts (TBD)
└── README.md
```

## 🚀 Getting Started

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Configure environment variables:
```bash
cp .env.example .env
# Edit .env with your database URL and secrets
```

4. Set up the database:
```bash
npm run prisma:generate
npm run prisma:migrate
```

5. Start the development server:
```bash
npm run dev
```

The API will be running at `http://localhost:3001`

## 📖 How It Works

### 1. Authentication Flow
1. User connects wallet (MetaMask) via RainbowKit
2. Backend generates a nonce for the user's address
3. User signs a SIWE message with their wallet
4. Backend verifies signature and issues JWT
5. JWT is used for authenticated API requests

### 2. Trading Flow
1. User places a BUY or SELL order for YES/NO shares
2. Matching engine checks for counter-orders
3. If match found: trade executes instantly
4. Balances are updated in PostgreSQL
5. Real-time updates sent via WebSocket (planned)

### 3. Share Pricing
- YES shares: Worth $1.00 if outcome is YES, $0.00 if NO
- NO shares: Worth $1.00 if outcome is NO, $0.00 if YES
- Price range: $0.00 - $1.00 per share
- Example: Buy YES at $0.60 → Profit $0.40 if YES wins

### 4. On-Chain Settlement
1. User deposits USDC to smart contract
2. Contract emits Deposit event
3. Indexer listens and updates off-chain balance
4. User trades with instant settlement
5. After resolution, user withdraws USDC from contract

## 📡 API Documentation

See [backend/README.md](./backend/README.md) for complete API documentation.

### Key Endpoints

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/api/auth/nonce` | GET | No | Get nonce for wallet signing |
| `/api/auth/verify` | POST | No | Verify signature, get JWT |
| `/api/markets` | GET | No | List all markets |
| `/api/orders` | POST | Yes | Place new order |
| `/api/orders/book/:id` | GET | No | Get order book depth |

## 🗺️ Development Roadmap

### Phase 1: Backend Core ✅
- [x] Project setup with TypeScript
- [x] Database schema design
- [x] SIWE authentication
- [x] Order matching engine
- [x] REST API endpoints

### Phase 2: Smart Contracts (Next)
- [ ] Write PredictionMarket.sol
- [ ] Implement USDC deposit/withdraw
- [ ] Add ERC-1155 share tokens
- [ ] Deploy to Polygon Amoy

### Phase 3: Frontend
- [ ] Next.js app setup
- [ ] RainbowKit integration
- [ ] Market listing page
- [ ] Trading interface
- [ ] Order book visualization

### Phase 4: Integration
- [ ] Connect frontend to backend
- [ ] Implement Viem indexer
- [ ] Add WebSocket for real-time updates
- [ ] End-to-end testing

### Phase 5: Production
- [ ] UMA Oracle integration
- [ ] Performance optimization
- [ ] Security audit
- [ ] Deployment

## 🎯 Learning Outcomes

By building this project, you'll learn:

- 🔐 **Web3 Authentication**: SIWE, signatures, JWT
- 📊 **Order Book Design**: Central Limit Order Book mechanics
- ⛓️ **Smart Contract Development**: Solidity, ERC-20, ERC-1155
- 🔄 **Event Indexing**: Listening to on-chain events
- 🏦 **Financial Systems**: Prediction market economics
- 🚀 **Full-Stack Development**: React, Node.js, PostgreSQL

## 🤝 Contributing

This is a learning project. Feel free to fork, experiment, and submit PRs!

## 📄 License

MIT License

## 🙏 Acknowledgments

- Inspired by Polymarket and Augur
- Built with modern Web3 best practices
- Designed for educational purposes
