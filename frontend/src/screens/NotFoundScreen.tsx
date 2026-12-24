import { Link } from 'react-router-dom';

/** Page introuvable — route « * » */
export default function NotFoundScreen() {
  return (
    <div className="nf fade">
      <h1 className="h" style={{ margin: 0, fontSize: 32 }}>Page introuvable</h1>
      <p className="s" style={{ margin: 0 }}>L’adresse demandée n’existe pas sur la plateforme d’archivage des projets de SI.</p>
      <Link to="/" className="btn btn-primary">Retour à la présentation</Link>
    </div>
  );
}
