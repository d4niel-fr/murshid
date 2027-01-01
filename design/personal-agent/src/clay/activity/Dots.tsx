import { Ellipsis } from '../glyphs';
import './dots.css';

/** Three crops of the same clay sculpture keep both finishes and their lighting. */
export function Dots() {
  return (
    <span className="clay-dots" aria-hidden="true">
      <Ellipsis size={18} />
      <Ellipsis size={18} />
      <Ellipsis size={18} />
    </span>
  );
}
