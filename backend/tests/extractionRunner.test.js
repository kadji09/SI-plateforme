const path = require('path');
const { createSerialQueue, extractReferencesInWorker } = require('../src/services/references/extractionRunner');

const FIXTURE = path.join(__dirname, 'fixtures', 'pdfs', 'refs-numbered-10p.pdf');

describe('file série', () => {
  test('les tâches s’exécutent une à une, dans l’ordre', async () => {
    const enqueue = createSerialQueue();
    const events = [];
    const task = (name, ms) => async () => {
      events.push(`debut ${name}`);
      await new Promise((r) => setTimeout(r, ms));
      events.push(`fin ${name}`);
      return name;
    };

    const results = await Promise.all([enqueue(task('A', 30)), enqueue(task('B', 5)), enqueue(task('C', 1))]);

    expect(results).toEqual(['A', 'B', 'C']);
    expect(events).toEqual(['debut A', 'fin A', 'debut B', 'fin B', 'debut C', 'fin C']);
  });

  test('une tâche en échec n’empêche pas la suivante', async () => {
    const enqueue = createSerialQueue();
    const failing = enqueue(async () => { throw new Error('échec voulu'); });
    const next = enqueue(async () => 'suivante');

    await expect(failing).rejects.toThrow('échec voulu');
    await expect(next).resolves.toBe('suivante');
  });
});

describe('worker d’extraction : délai et arrêt réel', () => {
  test('dépassement du délai : rejet « délai dépassé », puis le worker suivant fonctionne', async () => {
    const started = Date.now();
    await expect(
      extractReferencesInWorker(FIXTURE, { scanPages: 3, timeoutMs: 1 })
    ).rejects.toThrow('délai dépassé');
    expect(Date.now() - started).toBeLessThan(5000);

    const result = await extractReferencesInWorker(FIXTURE, { scanPages: 3, timeoutMs: 30000 });
    expect(result.status).toBe('done');
    expect(result.items).toHaveLength(8);
  });

  test('un fichier absent produit une erreur propre, sans contenu de fichier', async () => {
    await expect(
      extractReferencesInWorker('/chemin/inexistant.pdf', { scanPages: 3, timeoutMs: 30000 })
    ).rejects.toThrow();
  });
});
