import { FaStar } from 'react-icons/fa';

type Props = {
  value: number;
  /** When given, the stars become clickable (rating form). Otherwise they are display only. */
  onChange?: (value: number) => void;
  size?: number;
};

/** Shows a rating out of 5 (read only) or lets the user pick one (with onChange). */
export default function Stars({ value, onChange, size = 18 }: Props) {
  return (
    <span className={onChange ? 'stars input' : 'stars'} aria-label={`${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button
            type="button"
            key={n}
            className={n <= value ? 'star on' : 'star'}
            onClick={() => onChange(n)}
            aria-label={`${n} étoile${n > 1 ? 's' : ''}`}
          >
            <FaStar size={size} />
          </button>
        ) : (
          <FaStar key={n} size={size} className={n <= Math.round(value) ? 'star on' : 'star'} />
        ),
      )}
    </span>
  );
}
