import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../utils/AuthContext';
import ThemeToggle from '../utils/ThemeToggle';

/** Connexion admin — route « /admin/connexion » */
export default function LoginScreen() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/admin/catalogue';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState<'credentials' | 'phone'>('credentials');
  const [error, setError] = useState<'invalid' | 'blocked' | 'invalid_phone' | null>(null);

  if (user) return <Navigate to="/admin/catalogue" replace />;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = step === 'phone' ? login(identifier, password, phone) : login(identifier, password);
    if (res.ok) {
      navigate(from, { replace: true });
      return;
    }
    if (res.reason === 'phone_required') {
      setStep('phone');
      setPhone('');
      setError(null);
      return;
    }
    setError(res.reason);
  };

  return (
    <div className="login">
      <div className="login-tools"><ThemeToggle /></div>
      <section className="card login-card">
        <header>
          <img src="/seal.png" alt="Logo" />
          <h1>Espace administrateur</h1>
          <p className="s" style={{ margin: 0, fontSize: 14 }}>Gestion de la plateforme d’archivage des projets de SI</p>
        </header>
        <form style={{ display: 'flex', flexDirection: 'column', gap: 16 }} onSubmit={onSubmit}>
          {step === 'credentials' ? (
            <>
              <label className="f" style={{ fontSize: 14 }}>
                Identifiant
                <input
                  className="input"
                  type="text"
                  placeholder="Votre identifiant"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
              </label>
              <label className="f" style={{ fontSize: 14 }}>
                Mot de passe
                <input
                  className="input"
                  type="password"
                  placeholder="••••••••••••"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
            </>
          ) : (
            <>
              <div className="status">
                Vérification Super Administrateur : entrez votre numéro de téléphone.
              </div>
              <label className="f" style={{ fontSize: 14 }}>
                Numéro de téléphone
                <input
                  className="input m"
                  type="tel"
                  placeholder="+237 6 00 00 00 00"
                  autoComplete="tel"
                  autoFocus
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </label>
            </>
          )}
          {error === 'invalid' && (
            <div role="alert" className="alert">Identifiant ou mot de passe incorrect. Veuillez réessayer.</div>
          )}
          {error === 'blocked' && (
            <div role="alert" className="alert">
              Accès bloqué : ce compte a expiré ou a été désactivé. Contactez le super administrateur.
            </div>
          )}
          {error === 'invalid_phone' && (
            <div role="alert" className="alert">Numéro de téléphone incorrect. Veuillez réessayer.</div>
          )}
          <button type="submit" className="btn btn-primary btn-block">
            {step === 'phone' ? 'Vérifier et se connecter' : 'Se connecter'}
          </button>
          {step === 'phone' && (
            <button
              type="button"
              className="btn btn-block"
              onClick={() => {
                setStep('credentials');
                setPhone('');
                setError(null);
              }}
            >
              ← Retour aux identifiants
            </button>
          )}
        </form>
      </section>
      <Link to="/" className="s" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, fontSize: 14, fontWeight: 600 }}>
        ← Retour à la présentation
      </Link>
    </div>
  );
}
