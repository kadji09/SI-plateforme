import { useRef } from 'react';
import type { DocFile } from './types';
import { formatSize } from './helpers';

type Props = {
  label: string;
  accept: string;
  file: DocFile | null;
  emptyText: string;
  chooseLabel?: string;
  onPick: (file: DocFile, raw: File) => void;
};

/** Zone de dépôt de fichier : nom + taille en mono, bouton « Remplacer » / « Choisir ». */
export default function FileDrop({ label, accept, file, emptyText, chooseLabel = 'Choisir', onPick }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="f">
      {label}
      <div className={`dz ${file ? 'ok' : ''}`}>
        {file ? (
          <span className="fname">
            {file.name}
            <small>{file.size}</small>
          </span>
        ) : (
          <span>{emptyText}</span>
        )}
        <button type="button" className="btn" style={{ minHeight: 44 }} onClick={() => input.current?.click()}>
          {file ? 'Remplacer' : chooseLabel}
        </button>
        <input
          ref={input}
          type="file"
          accept={accept}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onPick({ name: f.name, size: formatSize(f.size) }, f);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
