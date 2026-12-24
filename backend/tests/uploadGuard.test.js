const { rejectOversizedUpload, MAX_TOTAL_BYTES } = require('../src/middlewares/uploadSizeGuard');

function run(contentLength) {
  const req = { headers: contentLength === undefined ? {} : { 'content-length': String(contentLength) } };
  const res = { set: jest.fn() };
  const next = jest.fn();
  rejectOversizedUpload(req, res, next);
  return { next, res };
}

describe('garde de taille avant multer', () => {
  test('déclaration au-delà de la somme des trois limites : 413 immédiat, connexion fermée', () => {
    const { next, res } = run(MAX_TOTAL_BYTES + 1);
    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toMatchObject({ status: 413, code: 'FILE_TOO_LARGE' });
    expect(res.set).toHaveBeenCalledWith('Connection', 'close');
  });

  test('déclaration raisonnable ou absente : laissée passer', () => {
    expect(run(1024).next).toHaveBeenCalledWith();
    expect(run(undefined).next).toHaveBeenCalledWith();
  });
});
