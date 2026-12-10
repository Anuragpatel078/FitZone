const dotenv = require('dotenv');
dotenv.config({ path: './.env' });

const mongoose = require('mongoose');
const connectDB = require('./src/config/db');
const app = require('./src/app');
const {
  startMembershipExpiryScheduler,
  stopMembershipExpiryScheduler,
} = require('./src/services/membershipExpiry.scheduler');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });

    if (process.env.NODE_ENV !== 'test') {
      startMembershipExpiryScheduler();
    }

    const gracefulShutdown = async (signal) => {
      console.log(`\nReceived ${signal}. Shutting down gracefully...`);

      stopMembershipExpiryScheduler();
      server.close(async () => {
        console.log('HTTP server closed');
        await mongoose.connection.close(false);
        console.log('MongoDB connection closed');
        process.exit(0);
      });

      setTimeout(() => {
        console.error('Could not close connections in time, forcefully shutting down');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();
