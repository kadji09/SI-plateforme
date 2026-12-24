const { assertDemoSchema } = require('../scripts/seed-demo');

describe('seed:demo schema guard', () => {
  test('refuse explicitement un schéma qui ne contient pas les colonnes attendues', async () => {
    const client = { query: jest.fn().mockResolvedValue({ rows: [] }) };

    await expect(assertDemoSchema(client)).rejects.toThrow(/Schéma de démonstration incomplet/);
    expect(client.query).toHaveBeenCalledTimes(1);
  });
});
