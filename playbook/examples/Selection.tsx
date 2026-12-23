import { useRef, useState } from 'react';
import {
  describeClassification,
  PatternViewer,
  sameTarget,
  type ElementTarget,
  type PatternViewerHandle,
} from '@open-patterns/opf-react';
import { tee } from '../patterns/tee';

export default function Selection() {
  const viewer = useRef<PatternViewerHandle>(null);
  const [selection, setSelection] = useState<readonly ElementTarget[]>([]);
  const [highlighted, setHighlighted] = useState<readonly ElementTarget[]>([]);

  return (
    <div className="split">
      <PatternViewer
        ref={viewer}
        data={tee}
        showControls={false}
        selectionMode="piece"
        multiSelect
        selection={selection}
        onSelectionChange={setSelection}
        highlighted={highlighted}
        captureScroll="focused"
      />
      <aside onPointerLeave={() => setHighlighted([])}>
        <ul className="pieces">
          {tee.pieces.map((piece, pieceIndex) => {
            const target: ElementTarget = { type: 'piece', pieceId: piece.id, pieceIndex };
            return (
              <li key={pieceIndex}>
                <button
                  type="button"
                  aria-pressed={selection.some((t) => sameTarget(t, target))}
                  onPointerEnter={() => setHighlighted([target])}
                  onClick={() => {
                    setSelection([target]);
                    viewer.current?.fit([target]);
                  }}
                >
                  {piece.name}
                  <small>{describeClassification(piece.classification)}</small>
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" onClick={() => viewer.current?.fit()}>
          Show all
        </button>
      </aside>
    </div>
  );
}
