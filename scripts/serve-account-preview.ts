import { serve } from '@hono/node-server'
import { app } from '../server/app'
import { postgresActive } from '../server/postgres'

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? '')
  if (url.pathname !== '/nhih_staff_preview' || !['127.0.0.1', 'localhost'].includes(url.hostname) ||
      process.env.PERSISTENCE !== 'postgres' || !postgresActive() ||
      process.env.NHIH_ACCOUNTS_PREVIEW !== '1' ||
      process.env.NHIH_ACCOUNT_ORIGIN !== 'http://localhost:8788') {
    throw new Error('Preview requires isolated localhost database, preview flag and http://localhost:8788 origin')
  }
  const server=serve({fetch: app.fetch,hostname:'127.0.0.1',port:8788},info => {
    console.log('NHIH isolated account pages: http://localhost:'+info.port+'/api/account/sign-in')
  })
  server.on('error',error => {
    console.error('Preview could not bind:',error.message)
    process.exitCode=1
  })
}

main().catch(error=>{console.error(error.message);process.exitCode=1})
