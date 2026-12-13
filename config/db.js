const mongoose = require('mongoose');
require('dotenv').config();

const connectDB = async () => {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
        console.log('ℹ️ MONGODB_URI not set; running in rates-only mode (JSON history).');
        return null;
    }

    try {
        const conn = await mongoose.connect(mongoUri, {
            family: 4,
            serverSelectionTimeoutMS: 5000
        });
        console.log('✅ Connected to MongoDB Atlas');
        return conn;
    } catch (err) {
        console.warn('⚠️ MongoDB Connection Warning (continuing without DB):', err.message);
        return null;
    }
};

module.exports = connectDB;
