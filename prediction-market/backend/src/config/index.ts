import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: process.env.PORT || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || 'default-secret-change-in-production',
  rpcUrl: process.env.RPC_URL || 'https://rpc-amoy.polygon.technology',
  contractAddress: process.env.CONTRACT_ADDRESS || '',
};
