/**
 * Coordinates operations that must be atomic from the application's perspective.
 * In-memory implementation serializes tasks via a promise queue.
 * Can be replaced by a DB transaction coordinator later without changing services.
 */
export interface IOperationCoordinator {
  run<T>(work: () => Promise<T>): Promise<T>;
}

export class InMemoryOperationCoordinator implements IOperationCoordinator {
  private queue: Promise<void> = Promise.resolve();

  async run<T>(work: () => Promise<T>): Promise<T> {
    const runNext = this.queue.then(work, work);
    // Keep the queue alive even if work fails.
    this.queue = runNext.then(
      () => undefined,
      () => undefined
    );
    return runNext;
  }
}
