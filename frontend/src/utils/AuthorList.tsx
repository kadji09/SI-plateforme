import { useId, useState } from 'react';
import { CloseIcon } from './Icons';

type Props = {
  label: string;
  placeholder: string;
  hint: string;
  items: string[];
  onChange: (items: string[]) => void;
};

/** Saisie d’une liste de noms : « Ajouter » (ou Entrée), puces retirables. Sert aux auteurs et aux superviseurs. */
export default function AuthorList({ label, placeholder, hint, items, onChange }: Props) {
  const labelId = useId();
  const [value, setValue] = useState('');

  const add = () => {
    const v = value.trim();
    if (!v) return;
    onChange([...items, v]);
    setValue('');
  };

  return (
    <div className="f tagbox">
      <span id={labelId}>{label}</span>
      <div className="tagrow">
        <input
          className="input"
          aria-labelledby={labelId}
          placeholder={placeholder}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn" onClick={add}>Ajouter</button>
      </div>
      <div className="pills">
        {items.map((name, i) => (
          <span className="pill" key={`${name}-${i}`}>
            {name}
            <button type="button" aria-label={`Retirer ${name}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>
              <CloseIcon />
            </button>
          </span>
        ))}
      </div>
      <span className="hint">{hint}</span>
    </div>
  );
}
