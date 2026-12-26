import http from 'http'
import { createApp } from './app.js'
import { attachSocket } from './socket/index.js'

/**
 * One HTTP server for Express and Socket.IO.
 *
 * Express is registered when the server is created, before Socket.IO attaches.
 * Socket.IO then wraps it: it answers /socket.io itself and passes every other
 * request to Express. Adding Express afterwards (server.on('request', app))
 * makes both answer the same request, and Express's 404 wins for long-polling,
 * which is the transport every browser starts with.
 */
export const createHttpServer = () => {
  let app = (req, res) => { res.statusCode = 503; res.end() }
  const server = http.createServer((req, res) => app(req, res))
  const io = attachSocket(server)
  app = createApp({ io })
  return { server, io, app }
}
