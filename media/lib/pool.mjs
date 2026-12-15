// Runs fn on every item, `limit` at a time, and returns the results in the order of the items.
export async function mapLimit(items, limit, fn) {
  const results = Array.from({ length: items.length })
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const index = next
      next += 1
      results[index] = await fn(items[index], index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))

  return results
}

// Returns run(fn): calls fn once fewer than `limit` calls are running, and resolves with its result.
export function createLimiter(limit) {
  let running = 0
  const waiting = []

  return async (fn) => {
    if (running < limit) {
      running += 1
    } else {
      // Woken up with the slot of a call that ends: a new call cannot take it meanwhile.
      await new Promise((resolve) => waiting.push(resolve))
    }
    try {
      return await fn()
    } finally {
      const next = waiting.shift()
      if (next) {
        next()
      } else {
        running -= 1
      }
    }
  }
}
