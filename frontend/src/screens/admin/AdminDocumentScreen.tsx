import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../utils/AuthContext';
import { useData } from '../../utils/DataContext';
import AuthorList from '../../utils/AuthorList';
import FileDrop from '../../utils/FileDrop';
import { BackIcon, ExpandIcon, RefreshIcon } from '../../utils/Icons';
import { computeInitials, countRefs, makeDocId, pickCover } from '../../utils/helpers';
import { parseSlashDate, slashToDisplay, toSlash, displayToSlash } from '../../utils/dates';
import { extractReferences } from '../../utils/references';
import type { ArchiveDoc, DocFile } from '../../utils/types';

/** Admin · Ajouter / modifier un document — routes « /admin/documents/nouveau » et « /admin/documents/:id/modifier » */
export default function AdminDocumentScreen() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const { docs, saveDoc } = useData();
  const { displayName } = useAuth();
  const existing = docs.find((d) => d.id === id);

  const [title, setTitle] = useState(existing?.title ?? '');
  const [date, setDate] = useState(existing ? displayToSlash(existing.date) : toSlash(new Date()));
  const [desc, setDesc] = useState(existing?.desc ?? '');
  const [authors, setAuthors] = useState<string[]>(existing?.authors ?? []);
  const [supervisors, setSupervisors] = useState<string[]>(existing?.supervisors ?? []);
  const [pdf, setPdf] = useState<DocFile | null>(existing?.pdf ?? null);
  const [pdfSource, setPdfSource] = useState<File | null>(null);
  const [pptx, setPptx] = useState<DocFile | null>(existing?.pptx ?? null);
  const [testUrl, setTestUrl] = useState(existing?.test?.url ?? '');
  const [image, setImage] = useState<{ name: string; url: string } | null>(
    existing?.profileImageUrl ? { name: 'Image de profil', url: existing.profileImageUrl } : null,
  );
  const [refs, setRefs] = useState(existing?.refs ?? '');
  const [refsOrig, setRefsOrig] = useState(existing?.refs ?? '');
  const [big, setBig] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState('');

  if (!isNew && !existing) {
    return (
      <div className="card empty">
        <b>Document introuvable</b>
        <span className="s">Ce document n’existe pas ou a été supprimé.</span>
        <Link to="/admin/catalogue" className="btn btn-primary">Retour au catalogue</Link>
      </div>
    );
  }

  const yearMatch = date.match(/(\d{4})/);
  const n = countRefs(refs);
  const edited = refs !== refsOrig;

  const statusText = edited
    ? 'Modifié manuellement · non enregistré'
    : refsOrig
      ? 'Extraites automatiquement du PDF · à vérifier avant publication'
      : 'Aucune référence pour l’instant · l’extraction automatique se fait depuis le PDF';

  const runExtraction = async (file: File | null) => {
    if (!file) {
      setExtractError('Choisissez le fichier PDF à analyser, puis relancez l’extraction.');
      return;
    }
    setExtracting(true);
    setExtractError('');
    try {
      const extracted = await extractReferences(file);
      setRefs(extracted);
      setRefsOrig(extracted);
      if (!extracted) setExtractError('Aucune référence détectée dans les six dernières pages. Vérifiez que le PDF contient du texte sélectionnable.');
    } catch {
      setExtractError('La lecture du PDF a échoué. Essayez un PDF contenant du texte sélectionnable.');
    } finally {
      setExtracting(false);
    }
  };

  const onReextract = () => runExtraction(pdfSource);

  const onPickPdf = (file: DocFile, raw: File) => {
    setPdf(file);
    setPdfSource(raw);
    setExtractError('');
    void runExtraction(raw);
  };

  const onPickImage = (_f: DocFile, raw: File) => setImage({ name: raw.name, url: URL.createObjectURL(raw) });

  const onSave = () => {
    const errs: string[] = [];
    if (!title.trim()) errs.push('Le nom du document est obligatoire.');
    const d = parseSlashDate(date);
    if (!d) errs.push('La date doit être au format jj/mm/aaaa.');
    if (authors.length === 0) errs.push('Ajoutez au moins un auteur.');
    if (!pdf) errs.push('Le fichier PDF est obligatoire.');
    if (testUrl.trim() && !/^https?:\/\//i.test(testUrl.trim())) errs.push('Le lien du site de test doit commencer par http:// ou https://.');
    setErrors(errs);
    if (errs.length || !d || !pdf) return;

    const doc: ArchiveDoc = {
      id: existing?.id ?? makeDocId(title, docs),
      title: title.trim(),
      desc: desc.trim(),
      date: slashToDisplay(date),
      year: d.getFullYear(),
      initials: existing && existing.title === title.trim() ? existing.initials : computeInitials(title),
      cover: existing?.cover ?? pickCover(docs.length),
      authors,
      supervisors,
      pdf,
      pptx,
      test: testUrl.trim() ? { url: testUrl.trim() } : null,
      refs,
      profileImageUrl: image?.url,
    };
    saveDoc(doc, isNew, displayName, edited);
    navigate('/admin/catalogue');
  };

  return (
    <>
      <nav className="crumbs rise" aria-label="Fil d’Ariane">
        <Link to="/admin/catalogue"><BackIcon />Catalogue</Link>
        <span aria-hidden="true">/</span>
        <span>{isNew ? 'Ajouter un document' : 'Modifier un document'}</span>
      </nav>
      <div className="main-head rise d1">
        <div>
          <h1>{isNew ? 'Ajouter un document' : 'Modifier le document'}</h1>
          <p>Les champs marqués * sont obligatoires.</p>
        </div>
      </div>

      <div className="edit-grid">
        <section className="card panel rise d2">
          <h2>Informations</h2>
          <label className="f">
            Nom du document *
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="f">
            Date *
            <input className="input m" value={date} placeholder="jj/mm/aaaa" onChange={(e) => setDate(e.target.value)} />
            <span className="m" style={{ fontSize: 12, color: 'var(--link)', fontWeight: 500 }}>
              Sera classé dans l’année {yearMatch ? yearMatch[1] : '—'}
            </span>
          </label>
          <label className="f">
            Description (facultative)
            <textarea className="input" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} />
          </label>

          <AuthorList
            label="Auteurs *"
            placeholder="Ex. Kadji Akoue"
            hint="Un nom par ajout, avec son titre écrit devant : « Pr », « Dr », « Ing. » (ou plusieurs) pour un enseignant, « Étudiant » pour un étudiant."
            items={authors}
            onChange={setAuthors}
          />
          <AuthorList
            label="Superviseur(s) (facultatif)"
            placeholder="Dr Tale"
            hint="Affiché sur la page du document sous « Sous la supervision de ». Reste masqué s’il est vide."
            items={supervisors}
            onChange={setSupervisors}
          />
        </section>

        <section className="card panel rise d3">
          <h2>Fichiers et liens</h2>
          <FileDrop
            label="Fichier PDF *"
            accept=".pdf,application/pdf"
            file={pdf}
            emptyText="Aucun fichier"
            onPick={onPickPdf}
          />
          <FileDrop
            label="PowerPoint (facultatif)"
            accept=".ppt,.pptx"
            file={pptx}
            emptyText="Aucun fichier"
            onPick={(f) => setPptx(f)}
          />
          <label className="f">
            Lien du site de test (facultatif)
            <input className="input" type="url" placeholder="https://" value={testUrl} onChange={(e) => setTestUrl(e.target.value)} />
            <span className="hint">Affiché en bouton « Accéder au site de test » sur la page du document.</span>
          </label>
          <FileDrop
            label="Image de profil (facultative)"
            accept="image/*"
            file={image ? { name: image.name, size: '' } : null}
            emptyText="Initiales si aucune image"
            onPick={onPickImage}
          />
        </section>
      </div>

      <section className="card panel rise d4">
        <div className="refs-head">
          <div>
            <h2>Références du document</h2>
            <span className="count">
              {n} {n > 1 ? 'références' : 'référence'} · affichées sur la carte du catalogue et sur la page du document
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={onReextract} disabled={extracting}>
              <RefreshIcon />{extracting ? 'Lecture du PDF…' : 'Ré-extraire depuis le PDF'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setBig((b) => !b)}
              aria-label={big ? 'Réduire la zone de texte' : 'Agrandir la zone de texte'}
            >
              <ExpandIcon />
              {big ? 'Réduire' : 'Agrandir'}
            </button>
          </div>
        </div>
        <span className={`status ${edited ? '' : 'warn'}`} role="status">{statusText}</span>
        {extractError && <div className="alert" role="status">{extractError}</div>}
        <label className="f">
          Texte des références
          <textarea className={`input refs-edit ${big ? 'big' : ''}`} value={refs} onChange={(e) => setRefs(e.target.value)} />
          <span className="hint">
            Une référence par ligne, de la forme « [1] … ». Corrigez ici les erreurs d’extraction : le texte enregistré remplace celui du PDF.
          </span>
        </label>
      </section>

      {errors.length > 0 && (
        <div role="alert">
          {errors.map((e) => <div key={e} className="alert">{e}</div>)}
        </div>
      )}

      <div className="sticky-bar">
        <button type="button" className="btn btn-primary" onClick={onSave}>
          {isNew ? 'Ajouter le document' : 'Enregistrer les modifications'}
        </button>
        <Link to="/admin/catalogue" className="btn">Annuler</Link>
      </div>
    </>
  );
}
