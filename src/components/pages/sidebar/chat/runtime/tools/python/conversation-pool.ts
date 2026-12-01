export type PoolSlot<T> = {
  value: T;
  queue: Promise<unknown>;
  pending: number;
  used: number;
  deleting: boolean;
};
export class ConversationPool<T> {
  readonly slots = new Map<string, PoolSlot<T>>();
  private clock = 0;
  private waiters = new Set<() => void>();
  constructor(
    private create: () => T,
    private dispose: (value: T) => void,
    private limit = 3,
  ) {}
  async run<R>(id: string, action: (value: T) => Promise<R>): Promise<R> {
    let slot = this.slots.get(id);
    while (!slot) {
      if (this.slots.size >= this.limit) {
        const idle = [...this.slots]
          .filter(([, item]) => item.pending === 0)
          .sort((a, b) => a[1].used - b[1].used)[0];
        if (idle) {
          this.dispose(idle[1].value);
          this.slots.delete(idle[0]);
        } else {
          await new Promise<void>((resolve) => this.waiters.add(resolve));
          slot = this.slots.get(id);
          continue;
        }
      }
      slot = {
        value: this.create(),
        queue: Promise.resolve(),
        pending: 0,
        used: ++this.clock,
        deleting: false,
      };
      this.slots.set(id, slot);
    }
    if (slot.deleting)
      throw new Error("Conversation workspace is being deleted");
    const current = slot;
    current.pending++;
    current.used = ++this.clock;
    const next = current.queue.then(() => action(current.value));
    current.queue = next.catch(() => undefined);
    try {
      return await next;
    } finally {
      current.pending--;
      current.used = ++this.clock;
      for (const wake of this.waiters) wake();
      this.waiters.clear();
    }
  }
  async remove(id: string) {
    const slot = this.slots.get(id);
    if (!slot) return;
    slot.deleting = true;
    await slot.queue;
    this.dispose(slot.value);
    this.slots.delete(id);
    for (const wake of this.waiters) wake();
    this.waiters.clear();
  }
}
