import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../../utils/AuthContext';
import { useData } from '../../utils/DataContext';
import { daysLeft, isoToSlash } from '../../utils/dates';
import { userStatus } from '../../utils/helpers';
import type { AdminUser } from '../../utils/types';

const DURATIONS = [
  { label: '1 mois', months: 1 },
  { label: '3 mois', months: 3 },
  { label: '6 mois', months: 6 },
  { label: '1 an', months: 12 },
];

function StatusTag({ u }: { u: AdminUser }) {
  const st = userStatus(u);
  if (st === 'expiring') return <span className="tag tag-pdf">Expire bientôt</span>;
  if (st === 'expired') return <span className="tag tag-err">Expiré</span>;
  if (st === 'disabled') return <span className="tag tag-off">Désactivé</span>;
  return <span className="tag tag-pptx">Actif</span>;
}

function Validity({ u }: { u: AdminUser }) {
  const st = userStatus(u);
  if (!u.validUntil) return <>Compte permanent</>;
  const left = daysLeft(u.validUntil);
  if (st === 'expired') return <>expiré le {isoToSlash(u.validUntil)}<span className="sm">Accès bloqué</span></>;
  if (st === 'disabled') return <>jusqu’au {isoToSlash(u.validUntil)}<span className="sm">Accès bloqué</span></>;
  return <>jusqu’au {isoToSlash(u.validUntil)}<span className="sm">{left} {left > 1 ? 'jours restants' : 'jour restant'}</span></>;
}

/** Admin · Utilisateurs — route « /admin/utilisateurs » */
export default function AdminUsersScreen() {
  const { users, addUser, updateUser, extendUser, setUserDisabled, deleteUser } = useData();
  const { user: me, displayName } = useAuth();
  const canManage = me?.role === 'super_admin';

  const formRef = useRef<HTMLElement>(null);
  const [lastName, setLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [months, setMonths] = useState(3);
  const [error, setError] = useState('');

  // Édition du profil de l'utilisateur connecté
  const [editingMe, setEditingMe] = useState(false);
  const [meLastName, setMeLastName] = useState('');
  const [meFirstName, setMeFirstName] = useState('');
  const [meEmail, setMeEmail] = useState('');
  const [mePhone, setMePhone] = useState('');
  const [mePassword, setMePassword] = useState('');
  const [meConfirmPassword, setMeConfirmPassword] = useState('');
  const [meError, setMeError] = useState('');
  const [meSaved, setMeSaved] = useState(false);

  // Pop-up de confirmation de suppression
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);

  const admins = users.filter((u) => u.role !== 'super_admin');

  useEffect(() => {
    if (!deleteTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDeleteTarget(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [deleteTarget]);

  const openEditMe = () => {
    if (!me) return;
    setMeLastName(me.lastName);
    setMeFirstName(me.firstName);
    setMeEmail(me.email);
    setMePhone(me.phone);
    setMePassword('');
    setMeConfirmPassword('');
    setMeError('');
    setMeSaved(false);
    setEditingMe(true);
  };

  const onSaveMe = (e: FormEvent) => {
    e.preventDefault();
    if (!me) return;
    if (!meLastName.trim() || !meFirstName.trim() || !meEmail.trim() || !mePhone.trim()) {
      setMeError('Les champs Nom, Prénom, Email et Téléphone sont obligatoires.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(meEmail.trim())) {
      setMeError('Adresse e-mail invalide.');
      return;
    }
    if (users.some((u) => u.id !== me.id && u.email.toLowerCase() === meEmail.trim().toLowerCase())) {
      setMeError('Un autre compte utilise déjà cette adresse e-mail.');
      return;
    }
    if (mePassword && mePassword !== meConfirmPassword) {
      setMeError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    updateUser(
      me.id,
      {
        lastName: meLastName.trim(),
        firstName: meFirstName.trim(),
        email: meEmail.trim(),
        phone: mePhone.trim(),
        ...(mePassword ? { password: mePassword } : {}),
      },
      `${meFirstName.trim()} ${meLastName.trim()}`,
    );
    setMeError('');
    setMePassword('');
    setMeConfirmPassword('');
    setEditingMe(false);
    setMeSaved(true);
  };

  const reset = () => {
    setLastName(''); setFirstName(''); setEmail(''); setPhone(''); setPassword(''); setConfirmPassword(''); setMonths(3); setError('');
  };

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!lastName.trim() || !firstName.trim() || !email.trim() || !phone.trim() || !password || !confirmPassword) {
      setError('Tous les champs marqués * sont obligatoires.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Adresse e-mail invalide.');
      return;
    }
    if (users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) {
      setError('Un compte existe déjà avec cette adresse e-mail.');
      return;
    }
    addUser({ lastName: lastName.trim(), firstName: firstName.trim(), email: email.trim(), phone: phone.trim(), password, validUntil: null, months }, displayName);
    reset();
  };

  const goToForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    formRef.current?.querySelector('input')?.focus();
  };

  return (
    <>
      <div className="main-head rise">
        <h1>Utilisateurs</h1>
        <a
          href="#creer"
          className="btn btn-tint"
          onClick={(e) => {
            e.preventDefault();
            goToForm();
          }}
        >
          Créer un administrateur
        </a>
      </div>

      {me && (
        <section className="card me-card me-card-lg rise d1" aria-label="Mon compte connecté">
          <div className="me-card-top">
            <i className="avatar avatar-lg">{(me.firstName[0] + me.lastName[0]).toUpperCase()}</i>
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <b className="h" style={{ fontSize: 20 }}>{me.firstName} {me.lastName}</b>
                <span className={`tag ${me.role === 'super_admin' ? 'tag-test' : 'tag-pdf'}`}>
                  {me.role === 'super_admin' ? 'Super administrateur' : 'Administrateur'}
                </span>
                <StatusTag u={me} />
              </div>
              <div className="s" style={{ fontSize: 14, marginTop: 6 }}>
                {me.email} · <span className="m">{me.phone}</span>
              </div>
              <div className="s" style={{ fontSize: 12, marginTop: 4 }}>
                <Validity u={me} />
              </div>
            </div>
            <div className="me-card-actions">
              {!editingMe && (
                <button type="button" className="btn btn-tint" onClick={openEditMe}>
                  Modifier mes informations
                </button>
              )}
            </div>
          </div>

          {meSaved && !editingMe && (
            <div className="status" role="status">
              Vos informations ont été mises à jour.
            </div>
          )}

          {editingMe && (
            <form className="me-edit-form" onSubmit={onSaveMe}>
              <div className="form-grid">
                <label className="f">Nom *<input className="input" value={meLastName} onChange={(e) => setMeLastName(e.target.value)} /></label>
                <label className="f">Prénom *<input className="input" value={meFirstName} onChange={(e) => setMeFirstName(e.target.value)} /></label>
                <label className="f">Adresse email *<input className="input" type="email" value={meEmail} onChange={(e) => setMeEmail(e.target.value)} /></label>
                <label className="f">Numéro de téléphone *<input className="input m" type="tel" value={mePhone} onChange={(e) => setMePhone(e.target.value)} /></label>
                <label className="f">Nouveau mot de passe<input className="input" type="password" placeholder="Laisser vide pour conserver" autoComplete="new-password" value={mePassword} onChange={(e) => setMePassword(e.target.value)} /></label>
                <label className="f">Confirmer le mot de passe<input className="input" type="password" placeholder="••••••••••••" autoComplete="new-password" value={meConfirmPassword} onChange={(e) => setMeConfirmPassword(e.target.value)} /></label>
              </div>
              {meError && <div role="alert" className="alert">{meError}</div>}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-primary">Enregistrer les modifications</button>
                <button type="button" className="btn" onClick={() => { setEditingMe(false); setMeError(''); }}>Annuler</button>
              </div>
            </form>
          )}
        </section>
      )}

      <div className="two-col">
        <div className="stack">
          <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }} className="rise d2">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <h2 className="h" style={{ margin: 0, fontSize: 20 }}>Administrateurs</h2>
              <span className="count">{admins.length} {admins.length > 1 ? 'comptes' : 'compte'}</span>
            </div>
            <div className="card gt" role="table" aria-label="Administrateurs">
              <div className="gt-in">
                <div className="gt-row gt-head cols-usr" role="row">
                  <span role="columnheader">Administrateur</span>
                  <span role="columnheader">Téléphone</span>
                  <span role="columnheader">Validité</span>
                  <span role="columnheader">Statut</span>
                  <span role="columnheader" className="end">Actions</span>
                </div>
                {admins.map((u) => {
                  const st = userStatus(u);
                  const blocked = st === 'expired' || st === 'disabled';
                  return (
                    <div className="gt-row cols-usr" role="row" key={u.id}>
                      <span role="cell"><b>{u.firstName} {u.lastName}</b><span className="sm">{u.email}</span></span>
                      <span role="cell" className="m">{u.phone}</span>
                      <span role="cell" className="m"><Validity u={u} /></span>
                      <span role="cell"><StatusTag u={u} /></span>
                      <span role="cell" className="end">
                        <button
                          type="button"
                          className="act-link"
                          disabled={!canManage}
                          onClick={() => extendUser(u.id, 3, displayName)}
                        >
                          {blocked ? 'Réactiver' : 'Prolonger'}
                        </button>
                        {' · '}
                        {blocked ? (
                          <button
                            type="button"
                            className="act-link del"
                            disabled={!canManage}
                            onClick={() => setDeleteTarget(u)}
                          >
                            Supprimer
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="act-link del"
                            disabled={!canManage}
                            onClick={() => setUserDisabled(u.id, true, displayName)}
                          >
                            Désactiver
                          </button>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
            {!canManage && (
              <span className="count">Seul le super administrateur peut créer, prolonger ou désactiver un compte.</span>
            )}
          </section>
        </div>

        <section id="creer" ref={formRef} className="card panel rise d3">
          <h2>Créer un administrateur</h2>
          <form onSubmit={onCreate} style={{ display: 'contents' }}>
            <div className="form-grid">
              <label className="f">Nom *<input className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} disabled={!canManage} /></label>
              <label className="f">Prénom *<input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} disabled={!canManage} /></label>
            </div>
            <label className="f">Adresse email *<input className="input" type="email" placeholder="prenom.nom@…" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!canManage} /></label>
            <label className="f">Numéro de téléphone *<input className="input m" type="tel" placeholder="+237 6 00 00 00 00" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={!canManage} /></label>
            <label className="f">Mot de passe *<input className="input" type="password" placeholder="••••••••••••" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={!canManage} /></label>
            <label className="f">Confirmer le mot de passe *<input className="input" type="password" placeholder="••••••••••••" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} disabled={!canManage} /></label>
            <label className="f">
              Durée de validité du compte *
              <select className="input" value={months} onChange={(e) => setMonths(Number(e.target.value))} disabled={!canManage}>
                {DURATIONS.map((d) => <option key={d.months} value={d.months}>{d.label}</option>)}
              </select>
              <span className="hint">À l’échéance, l’accès est bloqué automatiquement.</span>
            </label>
            {error && <div role="alert" className="alert">{error}</div>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={!canManage}>Créer le compte</button>
              <button type="button" className="btn" onClick={reset}>Annuler</button>
            </div>
          </form>
        </section>
      </div>

      {deleteTarget && (
        <div className="modal-backdrop" role="presentation" onClick={() => setDeleteTarget(null)}>
          <div
            className="card modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="del-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="del-modal-title" className="h">Confirmer la suppression</h2>
            <p className="s" style={{ margin: 0 }}>
              Voulez-vous vraiment supprimer le compte administrateur de{' '}
              <b style={{ color: 'var(--text)' }}>{deleteTarget.firstName} {deleteTarget.lastName}</b>{' '}
              ({deleteTarget.email}) ? Cette action est définitive.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setDeleteTarget(null)}>Annuler</button>
              <button
                type="button"
                className="btn btn-danger-solid"
                onClick={() => {
                  deleteUser(deleteTarget.id, displayName);
                  setDeleteTarget(null);
                }}
              >
                Supprimer le compte
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
