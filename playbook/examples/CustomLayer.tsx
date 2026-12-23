import { PatternViewer, useViewer } from '@open-patterns/opf-react';
import { formatLength } from '@open-patterns/opf-react/drawing';
import { tee } from '../patterns/tee';

/** The width of every piece, in its default size. */
function Widths() {
  const { pattern, shown, uiScale } = useViewer();
  const px = 1 / uiScale;

  return shown
    .filter((snapshot) => snapshot.isDefault)
    .map(({ key, bbox: { minX, maxX, maxY } }) => (
      <g key={key} pointerEvents="none">
        <path
          d={`M ${minX} ${maxY + 6 * px} v ${8 * px} M ${maxX} ${maxY + 6 * px} v ${8 * px} M ${minX} ${maxY + 10 * px} H ${maxX}`}
          stroke="var(--stitch)"
          strokeWidth={px}
        />
        <text x={(minX + maxX) / 2} y={maxY + 23 * px} fill="var(--stitch)" fontSize={11 * px} textAnchor="middle">
          {formatLength(maxX - minX, pattern.unit)}
        </text>
      </g>
    ));
}

export default function CustomLayer() {
  return (
    <PatternViewer
      data={tee}
      defaultOptions={{ grading: false }}
      showControls={false}
      fitPadding={{ bottom: 20 }}
      captureScroll="focused"
    >
      <Widths />
    </PatternViewer>
  );
}
