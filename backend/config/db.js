import mongoose from 'mongoose'

/**
 * connectDB — connects to MongoDB with exponential backoff retry.
 * OPS-01 FIX: Prevents immediate process.exit(1) on transient startup
 * failures (container boot order, network flap, Atlas cold start).
 */
const connectDB = async (retries = 5, delayMs = 5000) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const conn = await mongoose.connect(process.env.MONGODB_URI)
      console.log(`MongoDB Connected: ${conn.connection.host} ✅`)
      return conn
    } catch (error) {
      console.error(`MongoDB Connection Attempt ${attempt}/${retries} Failed: ${error.message}`)
      if (attempt === retries) {
        console.error('All database connection retries exhausted. Exiting.')
        process.exit(1)
      }
      // Exponential backoff: 5s → 10s → 20s → 40s
      const wait = delayMs * Math.pow(2, attempt - 1)
      console.log(`Retrying in ${wait / 1000}s...`)
      await new Promise(res => setTimeout(res, wait))
    }
  }
}

export default connectDB