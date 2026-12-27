import test from 'node:test'
import { readFileSync } from 'node:fs'
import { inspectViews } from './views.js'
test('render text and action bindings', async () => {
  await inspectViews((name) => readFileSync(name + '.js', 'utf8'))
})
