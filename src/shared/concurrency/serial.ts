/** 串行队列：前序失败不阻塞后续，错误由调用方处理。沿用原工程的队列语义。 */
export type SerialQueue = <T>(task: () => Promise<T>) => Promise<T>;
export function createSerialQueue(): SerialQueue {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const run = tail.then(task);
    tail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };
}
