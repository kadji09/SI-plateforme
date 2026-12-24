import type { CoverClass } from './types';

type Props = { cover: CoverClass; initials: string; imageUrl?: string };

/** Couverture colorée portant les initiales du document (ou son image de profil). */
export default function Cover({ cover, initials, imageUrl }: Props) {
  if (imageUrl) {
    return (
      <i
        className={`cover ${cover}`}
        style={{ backgroundImage: `url(${imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
        role="img"
        aria-label={`Image du document ${initials}`}
      />
    );
  }
  return (
    <i className={`cover ${cover}`}>
      <span>{initials}</span>
    </i>
  );
}
