import { readdirSync, readFileSync } from 'node:fs'
export const ddl = readdirSync('drizzle')
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => readFileSync('drizzle/' + f, 'utf8'))
  .join('\n--> statement-breakpoint\n')
