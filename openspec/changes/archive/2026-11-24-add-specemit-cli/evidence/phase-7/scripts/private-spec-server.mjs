import http from 'node:http'
import { readFileSync } from 'node:fs'
const body = readFileSync(process.argv[2], 'utf8')
http
  .createServer((req, res) => {
    if (req.url === '/openapi.yaml') {
      res.setHeader('content-type', 'application/yaml')
      return res.end(body)
    }
    if (req.url === '/private.yaml') {
      if (req.headers.authorization !== 'Bearer demo-token') {
        res.statusCode = 401
        return res.end('unauthorized')
      }
      res.setHeader('content-type', 'application/yaml')
      return res.end(body)
    }
    if (req.url === '/slow.yaml') {
      setTimeout(() => {
        res.end(body)
      }, 6000)
      return
    }
    res.statusCode = 404
    res.end('nope')
  })
  .listen(Number(process.argv[3]), '127.0.0.1')
