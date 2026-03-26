// src/index.ts
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import locationRoutes from './routes/location.routes';
import activityRoutes from './routes/activity.routes';

dotenv.config({ path: __dirname + '/../../backend/.env' });

const app = express();
app.use(cors());
app.use(express.json());

// Connect to MongoDB
mongoose
  .connect(process.env.MONGODB_URI!, {
    // options can be added if needed
  })
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB connection error', err));

// Register routes
app.use(locationRoutes);
app.use(activityRoutes);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`🚀 Backend listening on http://localhost:${PORT}`));
