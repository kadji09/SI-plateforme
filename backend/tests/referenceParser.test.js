const { parseReferences } = require('../src/services/references/referenceParser');

const body = (text = 'Texte du corps de l’article, suffisamment long pour dépasser le seuil de caractères.') =>
  [text, text, text];

const pageOf = (pageNumber, lines) => ({ pageNumber, lines });
const NOW = new Date('2026-12-08T10:00:00Z');

describe('algorithme d’extraction des références (sans fichier)', () => {
  test('références numérotées : 8 entrées en confiance haute, année et DOI extraits', () => {
    const entries = Array.from({ length: 8 }, (_, i) => `[${i + 1}] Auteur${i}, A., Titre numéro ${i + 1}, Revue, ${2015 + i}.`);
    entries[0] += ' doi:10.1234/abc.2015';
    const result = parseReferences({
      pages: [pageOf(9, body()), pageOf(10, ['Références', ...entries])],
      now: NOW,
    });

    expect(result.status).toBe('done');
    expect(result.items).toHaveLength(8);
    expect(result.items.every((item) => item.confidence === 'high')).toBe(true);
    expect(result.items[0]).toMatchObject({ year: 2015, doi: '10.1234/abc.2015' });
    expect(result.items[7].year).toBe(2022);
  });

  test('style auteur-date : une entrée sur plusieurs lignes est recollée, les mots coupés aussi', () => {
    const result = parseReferences({
      pages: [pageOf(10, [
        'Bibliographie',
        'Dupont, J. (2019). Une analyse de la récupé-',
        'ration des sols en zone tropicale.',
        'Martin, B. (2020). Autre travail sur les sols.',
      ])],
      now: NOW,
    });

    expect(result.items).toHaveLength(2);
    expect(result.items[0].rawText).toBe(
      'Dupont, J. (2019). Une analyse de la récupération des sols en zone tropicale.'
    );
    expect(result.items[0]).toMatchObject({ year: 2019, confidence: 'high', authors: 'Dupont, J.' });
  });

  test('la section Annexe, qui suit les références, est exclue', () => {
    const result = parseReferences({
      pages: [pageOf(10, [
        'Références',
        '[1] Dupont A., Titre, 2018.',
        'Annexe A',
        '[2] Texte d’annexe qui ne doit pas être une référence, 2017.',
      ])],
      now: NOW,
    });

    expect(result.items.map((i) => i.rawText)).toEqual(['[1] Dupont A., Titre, 2018.']);
  });

  test('en-têtes répétés sur plusieurs pages et numéros de page : retirés', () => {
    const result = parseReferences({
      pages: [
        pageOf(9, ['ARCHIVES SI 2026', 'Références', '[1] Dupont A., Premier titre, 2019.', '9']),
        pageOf(10, ['ARCHIVES SI 2026', '[2] Martin B., Second titre, 2020.', '10']),
      ],
      now: NOW,
    });

    expect(result.items).toHaveLength(2);
    expect(result.items.some((i) => i.rawText.includes('ARCHIVES'))).toBe(false);
  });

  test('pas de section de références : entrées numérotées avec année en confiance basse', () => {
    const result = parseReferences({
      pages: [pageOf(10, ['[1] Dupont A., Un titre, 2019.', 'Un paragraphe de texte sans numéro ni année.'])],
      now: NOW,
    });

    expect(result.sectionFound).toBe(false);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].confidence).toBe('low');
  });

  test('pas de section et aucune entrée exploitable : statut none', () => {
    const result = parseReferences({
      pages: [pageOf(10, body())],
      now: NOW,
    });
    expect(result.status).toBe('none');
    expect(result.items).toEqual([]);
  });

  test('moins de 50 caractères de texte : statut no_text', () => {
    const result = parseReferences({ pages: [pageOf(10, ['Ab'])], now: NOW });
    expect(result.status).toBe('no_text');
  });

  test('titre trouvé mais entrée sans marqueur ni année : confiance moyenne', () => {
    const result = parseReferences({
      pages: [pageOf(10, ['Références', 'Une ligne de référence sans année ni numéro, très longue quand même.'])],
      now: NOW,
    });
    expect(result.items[0].confidence).toBe('medium');
  });

  test('URL http/https extraite sans la ponctuation finale ; javascript: jamais retenue', () => {
    const result = parseReferences({
      pages: [pageOf(10, [
        'Références',
        '[1] Dupont A., Rapport, 2021. Disponible sur https://exemple.cm/rapport.',
        '[2] Martin B., Note, 2022. javascript:alert(1) lien dangereux.',
      ])],
      now: NOW,
    });
    expect(result.items[0].url).toBe('https://exemple.cm/rapport');
    expect(result.items[1].url).toBeNull();
  });

  test('plafond de 200 entrées', () => {
    const entries = Array.from({ length: 250 }, (_, i) => `[${i + 1}] Auteur${i} A., Titre ${i}, ${2000 + (i % 20)}.`);
    const result = parseReferences({ pages: [pageOf(10, ['Références', ...entries])], now: NOW });
    expect(result.items).toHaveLength(200);
    expect(result.truncated).toBe(true);
  });

  test('année hors plage (après l’année en cours + 1) : ignorée', () => {
    const result = parseReferences({
      pages: [pageOf(9, body()), pageOf(10, ['Références', '[1] Dupont A., Titre futur, 2099.'])],
      now: NOW,
    });
    expect(result.items[0].year).toBeNull();
  });

  test('titre numéroté (« 7. Références ») ou composé (« Bibliographie et webographie ») reconnu', () => {
    for (const title of ['7. Références', 'VII - Bibliographie', 'Bibliographie et webographie', 'Liste des références']) {
      const result = parseReferences({
        pages: [pageOf(9, body()), pageOf(10, [title, '[1] Dupont A., Titre, 2019.', '[2] Martin B., Autre, 2020.'])],
        now: NOW,
      });
      expect(result.sectionFound).toBe(true);
      expect(result.items).toHaveLength(2);
      expect(result.items[0].confidence).toBe('high');
    }
  });

  test('année avec suffixe APA (2019a) extraite ; année dans une norme ISO ignorée', () => {
    const apa = parseReferences({
      pages: [pageOf(10, ['Références', 'Dupont, J. (2019a). Titre un.', 'Dupont, J. (2019b). Titre deux.'])],
      now: NOW,
    });
    expect(apa.items.map((i) => i.year)).toEqual([2019, 2019]);

    const iso = parseReferences({
      pages: [pageOf(10, ['Références', '[1] ISO/IEC, Norme ISO 27001:2013 sur la sécurité, 2022.'])],
      now: NOW,
    });
    expect(iso.items[0].year).toBe(2022);
  });

  test('style « NOM Prénom (année) » : une entrée par auteur', () => {
    const result = parseReferences({
      pages: [pageOf(10, [
        'Bibliographie',
        'DUPONT Jean (2019). Un livre sur les réseaux.',
        'MARTIN Paul et NKOA Éric (2020). Un autre livre sur les bases de données.',
      ])],
      now: NOW,
    });
    expect(result.items).toHaveLength(2);
    expect(result.items[1].year).toBe(2020);
  });

  test('« Annexe 1 : Intitulé » arrête la section ; un « Sources » d’annexe ne remplace pas le vrai titre', () => {
    const result = parseReferences({
      pages: [pageOf(10, [
        'Références',
        '[1] Dupont A., Titre, 2019.',
        '[2] Martin B., Autre, 2020.',
        'Annexe 1 : Questionnaire d’enquête',
        '[3] Question de l’annexe, 2021 réponses.',
        'Sources',
        'Enquête de terrain 2024, rapport interne.',
      ])],
      now: NOW,
    });
    expect(result.items.map((i) => i.rawText)).toEqual([
      '[1] Dupont A., Titre, 2019.',
      '[2] Martin B., Autre, 2020.',
    ]);
  });

  test('année seule sur sa ligne : conservée dans l’entrée ; numéro de page seul : retiré', () => {
    const result = parseReferences({
      pages: [pageOf(10, [
        'Références',
        '[1] Dupont A., Un titre assez long qui',
        'se poursuit, Revue des sciences,',
        '2019',
        '12',
        '[2] Martin B., Autre titre, 2020.',
      ])],
      now: NOW,
    });
    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toMatchObject({ year: 2019, confidence: 'high' });
    expect(result.items[0].rawText).not.toMatch(/ 12$/);
  });
});
