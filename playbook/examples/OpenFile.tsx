import { useState, type ChangeEvent } from 'react';
import { convertDxf } from '@open-patterns/dxf2opf';
import { validate } from '@open-patterns/opf/validate';
import { PatternViewer, type AnyOpfDocument } from '@open-patterns/opf-react';
import { tee } from '../patterns/tee';

async function read(file: File): Promise<AnyOpfDocument> {
  const document = /\.dxf$/i.test(file.name)
    ? convertDxf(new Uint8Array(await file.arrayBuffer())).document
    : JSON.parse(await file.text());
  // The viewer expects a valid document.
  const { errors } = validate(document);
  if (errors.length) throw new Error(`This is not a valid OPF document: ${errors[0]}`);
  return document;
}

export default function OpenFile() {
  const [data, setData] = useState<AnyOpfDocument>(tee);
  const [error, setError] = useState('');

  const open = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setData(await read(file));
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  return (
    <div className="stack">
      <p>
        <label>
          Open an <code>.opf.json</code> or <code>.dxf</code> file{' '}
          <input type="file" accept=".json,.dxf" onChange={open} />
        </label>
        {error && <strong role="alert">{error}</strong>}
      </p>
      <PatternViewer data={data} captureScroll="focused" />
    </div>
  );
}
