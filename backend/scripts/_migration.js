/**
 * Shared guard for one-off migration scripts. They are meant to run against the real
 * database, so they never run by accident: a dry run is the default, and writing needs
 * --apply plus MIGRATION_CONFIRM set to the database name.
 */
import 'dotenv/config'
import mongoose from 'mongoose'

export async function runMigration(name, fn) {
  const apply = process.argv.includes('--apply')
  const uri = process.env.MONGODB_URI
  if (!uri) { console.error('MONGODB_URI is not set'); process.exit(1) }
  await mongoose.connect(uri)
  const dbName = mongoose.connection.db.databaseName
  if (apply && process.env.MIGRATION_CONFIRM !== dbName) {
    console.error(`[${name}] To write, set MIGRATION_CONFIRM=${dbName} and pass --apply. Nothing was changed.`)
    await mongoose.disconnect(); process.exit(1)
  }
  console.log(`[${name}] database "${dbName}" — ${apply ? 'APPLYING changes' : 'dry run (no writes)'}`)
  try {
    const summary = await fn({ apply })
    console.log(`[${name}]`, summary)
  } finally {
    await mongoose.disconnect()
  }
}
