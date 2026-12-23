import { useState } from 'react';
import { DEFAULT_DISPLAY_OPTIONS, PatternViewer, sizeColor } from '@open-patterns/opf-react';
import { tee } from '../patterns/tee';

export default function OwnControls() {
  const [options, setOptions] = useState(DEFAULT_DISPLAY_OPTIONS);
  const [sizes, setSizes] = useState<ReadonlySet<string>>(new Set(tee.sizes));

  const toggleSize = (size: string) => {
    const next = new Set(sizes);
    if (!next.delete(size)) next.add(size);
    setSizes(next);
  };

  return (
    <div className="split">
      <PatternViewer
        data={tee}
        showControls={false}
        options={options}
        onOptionsChange={setOptions}
        visibleSizes={sizes}
        onVisibleSizesChange={setSizes}
        captureScroll="focused"
      />
      <aside>
        <fieldset>
          <legend>Sizes</legend>
          {tee.sizes.map((size) => (
            <label key={size}>
              <input type="checkbox" checked={sizes.has(size)} onChange={() => toggleSize(size)} />
              <i style={{ background: sizeColor(size, tee.sizes) }} />
              {size}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Construction</legend>
          {(['sewing', 'topstitching', 'notches', 'grainLine'] as const).map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={options[key]}
                onChange={(e) => setOptions({ ...options, [key]: e.target.checked })}
              />
              {{ sewing: 'Seams', topstitching: 'Topstitching', notches: 'Notches', grainLine: 'Grain line' }[key]}
            </label>
          ))}
        </fieldset>
      </aside>
    </div>
  );
}
