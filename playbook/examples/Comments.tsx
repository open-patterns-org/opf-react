import { useRef, useState } from 'react';
import { PatternViewer, Pin, type PatternViewerHandle } from '@open-patterns/opf-react';
import { tee } from '../patterns/tee';

interface Note {
  x: number;
  y: number;
  text: string;
}

export default function Comments() {
  const viewer = useRef<PatternViewerHandle>(null);
  const [notes, setNotes] = useState<Note[]>([{ x: 0, y: 575, text: 'Can we make the neckline 1 cm deeper?' }]);
  const [open, setOpen] = useState<number | null>(0);

  return (
    <PatternViewer
      ref={viewer}
      data={tee}
      showControls={false}
      defaultOptions={{ grading: false }}
      captureScroll="focused"
      onElementClick={(info, event) => {
        if (!info) return setOpen(null);
        const { x, y } = viewer.current!.toDocument(event.clientX, event.clientY);
        setNotes([...notes, { x, y, text: `Note on ${info.pieceName}` }]);
        setOpen(notes.length);
      }}
      overlay={notes.map((note, i) => (
        <Pin key={i} x={note.x} y={note.y} style={{ zIndex: open === i ? 1 : 0 }}>
          <button
            type="button"
            className="pin"
            aria-label={`Note ${i + 1}`}
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
          >
            {i + 1}
          </button>
          {open === i && (
            <textarea
              className="note"
              aria-label={`Text of note ${i + 1}`}
              value={note.text}
              onChange={(e) => setNotes(notes.map((n, k) => (k === i ? { ...n, text: e.target.value } : n)))}
            />
          )}
        </Pin>
      ))}
    />
  );
}
