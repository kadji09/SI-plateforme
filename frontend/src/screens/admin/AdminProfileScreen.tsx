import { useState, type FormEvent } from 'react';
import { useAuth } from '../../utils/AuthContext';
import { useData } from '../../utils/DataContext';

export default function AdminProfileScreen() {
  const { user: me, displayName } = useAuth();
  const { users, updateUser } = useData();
  const [lastName, setLastName] = useState(me?.lastName ?? '');
  const [firstName, setFirstName] = useState(me?.firstName ?? '');
  const [email, setEmail] = useState(me?.email ?? '');
  const [phone, setPhone] = useState(me?.phone ?? '');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const onSave = (e: FormEvent) => {
    e.preventDefault();
    setSaved(false);
    if (!me) return;
    if (!lastName.trim() || !firstName.trim() || !email.trim() || !phone.trim()) {
      setError('Nom, prénom, e-mail et téléphone sont obligatoires.'); return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Adresse e-mail invalide.'); return; }
    if (users.some((u) => u.id !== me.id && u.email.toLowerCase() === email.trim().toLowerCase())) {
      setError('Un autre compte utilise déjà cette adresse e-mail.'); return;
    }
    if (password && password !== passwordConfirmation) {
      setError('La confirmation du mot de passe ne correspond pas.'); return;
    }
    updateUser(me.id, { lastName: lastName.trim(), firstName: firstName.trim(), email: email.trim(), phone: phone.trim(), ...(password ? { password } : {}) }, displayName);
    setPassword(''); setPasswordConfirmation(''); setError(''); setSaved(true);
  };

  return (
    <>
      <div className="main-head"><h1>Profil</h1></div>
      <section className="card panel" aria-labelledby="mon-profil">
        <h2 id="mon-profil">Mon profil</h2>
        <form onSubmit={onSave} style={{ display: 'contents' }}>
          <div className="form-grid">
            <label className="f">Nom *<input className="input" value={lastName} onChange={(e) => { setLastName(e.target.value); setSaved(false); }} autoComplete="family-name" /></label>
            <label className="f">Prénom *<input className="input" value={firstName} onChange={(e) => { setFirstName(e.target.value); setSaved(false); }} autoComplete="given-name" /></label>
          </div>
          <div className="form-grid">
            <label className="f">Adresse email *<input className="input" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setSaved(false); }} autoComplete="email" /></label>
            <label className="f">Numéro de téléphone *<input className="input m" type="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setSaved(false); }} autoComplete="tel" /></label>
          </div>
          <label className="f">Nouveau mot de passe<input className="input" type="password" placeholder="Laisser vide pour le conserver" autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.target.value); setSaved(false); }} />
            {me?.role === 'super_admin' && <span className="hint">Le numéro de téléphone est demandé à chacune de vos connexions.</span>}
          </label>
          <label className="f">Confirmer le nouveau mot de passe<input className="input" type="password" placeholder="Saisir à nouveau le nouveau mot de passe" autoComplete="new-password" value={passwordConfirmation} onChange={(e) => { setPasswordConfirmation(e.target.value); setSaved(false); }} /></label>
          {error && <div role="alert" className="alert">{error}</div>}
          {saved && <div role="status" className="status">Vos informations ont été enregistrées.</div>}
          <button type="submit" className="btn btn-primary">Enregistrer mes informations</button>
        </form>
      </section>
    </>
  );
}
