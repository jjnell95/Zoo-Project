/** A deferred script fetch can outlive the Worker constructor. Keep the
 * blob available until the worker responds, including in local WebKit tabs.
 * A timer also covers a worker terminated before it sends its first reply. */
export function embeddedWorker(script: string, name: string): Worker {
  const url = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }));
  let worker: Worker;
  try { worker = new Worker(url, {name}); }
  catch (error) { URL.revokeObjectURL(url); throw error; }
  const release = () => {
    clearTimeout(expiry);
    worker.removeEventListener('message', release);
    worker.removeEventListener('error', release);
    URL.revokeObjectURL(url);
  };
  const expiry = setTimeout(release, 30_000);
  worker.addEventListener('message', release);
  worker.addEventListener('error', release);
  return worker;
}
