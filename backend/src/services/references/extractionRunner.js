const path = require('path');
const { Worker } = require('worker_threads');

const WORKER_FILE = path.join(__dirname, 'extractionWorker.js');

// File série : une tâche à la fois. Une tâche en échec n'empêche pas les suivantes.
function createSerialQueue() {
  let tail = Promise.resolve();
  return (task) => {
    const run = tail.then(task);
    tail = run.catch(() => {});
    return run;
  };
}

const enqueue = createSerialQueue();

function runWorker({ pdfPath, scanPages, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_FILE, { workerData: { pdfPath, scanPages } });
    let settled = false;
    let timer = null;

    const settle = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn(value);
    };

    timer = setTimeout(() => {
      settle(reject, new Error('délai dépassé'));
      worker.terminate(); // arrêt réel du travail, contrairement à un simple abandon de promesse
    }, timeoutMs);

    worker.once('message', (msg) => {
      if (msg.ok) settle(resolve, msg.result);
      else settle(reject, new Error(msg.message));
      worker.terminate();
    });
    worker.once('error', (err) => settle(reject, err));
    worker.once('exit', (code) => settle(reject, new Error(`worker arrêté (code ${code})`)));
  });
}

function extractReferencesInWorker(pdfPath, { scanPages, timeoutMs }) {
  return enqueue(() => runWorker({ pdfPath, scanPages, timeoutMs }));
}

module.exports = { extractReferencesInWorker, createSerialQueue };
