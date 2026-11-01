// Debug logger and small timing helpers.
const stackTimeout: Record<string, number | undefined> = {
  global: undefined
}

/**
 * Delay execution of function
 *
 * When the function is called multiple times, it will only execute the last call
 * after the delay time has passed.
 *
 * The param "id" is for differentiating between different stacks of timeouts.
 *
 * @param func
 * @param delayTime
 * @param id - its like a scope
 */
export function delayExecution(func: () => any, delayTime: number = 50, id = 'global'): void {
  if (stackTimeout[id]) {
    clearTimeout(stackTimeout[id])
  }

  stackTimeout[id] = setTimeout(() => {
    func()
  }, delayTime) as unknown as number
}

const executionQueues: Record<string, Promise<void>> = {}

/**
 * Queue execution of function
 * @param func - function to execute
 * @param delayTime - delay time
 * @param id - id of the queue
 */
export function queueExecution(func: () => any, delayTime: number = 50, id: string = 'global'): void {
  // Ensure an entry for the given `id` exists in the executionQueues
  if (executionQueues[id] === undefined) {
    executionQueues[id] = Promise.resolve()
  }

  // Chain the execution of the new function onto the existing queue
  executionQueues[id] = executionQueues[id]
    .then(async () => {
      await new Promise(resolve => setTimeout(resolve, delayTime))
      func()
    })
    .catch(err => {
      console.error(`Error in queueExecution (id: ${id}):`, err)
    })
}

/**
 * Delay execution for a given number of milliseconds.
 * @param ms - The number of milliseconds to delay
 * @returns A Promise that resolves after the delay
 */
export async function delay(ms: number): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, ms))
}

class DevLogger {
  logPrefix = "rwprm"

  setPrefix(v: string) {
    this.logPrefix = v
  }

  shouldDebug(): boolean {
    if (process.env.NODE_ENV === 'test') {
      return false
    }
    if (typeof window === 'undefined') return false

    const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname)
    const urlParams = new URLSearchParams(window.location.search)
    const isDebugParam = urlParams.get('debug') === '1'

    return isLocalhost || isDebugParam
  }

  /**
   * Helper method to log with a stack trace.
   * @param method - The console method to use (only callable methods).
   * @param args - The arguments to pass to the console method.
   */
  private logWithStack(method: 'log' | 'warn' | 'debug' | 'error' | 'info', args: unknown[]): void {
    if (this.shouldDebug()) {
      // const error = new Error()
      // const stack = error.stack ? error.stack.split('\n').slice(3, 10).join('\n') : ''
      // console[method]('[ttsDebug]', ...args, stack)
      console[method](`[${this.logPrefix}]`, ...args)
    }
  }

  log(...args: unknown[]): void {
    this.logWithStack('log', args)
  }

  warn(...args: unknown[]): void {
    this.logWithStack('warn', args)
  }

  debug(...args: unknown[]): void {
    this.logWithStack('debug', args)
  }

  error(...args: unknown[]): void {
    this.logWithStack('error', args)
  }

  info(...args: unknown[]): void {
    this.logWithStack('info', args)
  }
}

export const devLog = new DevLogger()
