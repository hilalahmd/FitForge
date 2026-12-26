// Must be the first import: ES modules evaluate imports before any code in this file.
import 'dotenv/config'

import dns from 'node:dns'
import mongoose from 'mongoose'
import { assertEnv } from './config/env.js'
import connectDB from './config/db.js'
import { createHttpServer } from './httpServer.js'
import { initializeRAG } from './modules/rag/rag.service.js'

dns.setDefaultResultOrder('ipv4first')
assertEnv()

const { server, io } = createHttpServer()

await connectDB()
initializeRAG()

const PORT = Number(process.env.PORT) || 5001
server.listen(PORT, () => console.log(`API and sockets listening on port ${PORT}`))

const shutdown = (signal, code = 0) => {
  console.log(`Received ${signal}, shutting down...`)
  const force = setTimeout(() => process.exit(1), 10000)
  force.unref()
  io.close()
  server.close(async () => {
    await mongoose.connection.close(false).catch(() => {})
    process.exit(code)
  })
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
process.on('unhandledRejection', (reason) => console.error('Unhandled promise rejection:', reason))
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err)
  shutdown('uncaughtException', 1)
})
