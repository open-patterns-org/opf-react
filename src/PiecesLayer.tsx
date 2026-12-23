import { memo, useMemo } from 'react';
import type { TextAnnotation } from '@open-patterns/opf';
import { useViewer } from './context.js';
import { hitProps, marksFor, readMarks, targetOf } from './elements.js';
import type { ContourType, PreparedPoint, PreparedSnapshot, PreparedStitch } from './prepare.js';
import { ACCENT_FILL, ELEMENT_STYLES, sizeColor, THEME } from './theme.js';
import type { DisplayOptions } from './types.js';

const CONTOUR_OPTION: Record<ContourType, keyof DisplayOptions> = {
  internalLine: 'internalLines',
  internalCutout: 'internalCutouts',
  sewLine: 'sewLines',
  stripeReference: 'references',
  plaidReference: 'references',
  gradeReference: 'references',
  grainLine: 'grainLine',
  mirrorLine: 'mirrorLine',
};

const POINT_OPTION: Record<PreparedPoint['type'], keyof DisplayOptions> = {
  notch: 'notches',
  drillHole: 'drillHoles',
  turnPoint: 'turnPoints',
  curvePoint: 'curvePoints',
};

/**
 * The pattern: pieces with their lines, points, texts, seams and topstitches.
 *
 * What is drawn is separate from what reacts to the pointer, and all pieces do one pass before the
 * next: so points win over lines, and lines over areas, also where pieces overlap.
 */
export function PiecesLayer() {
  const { pattern, shown, options, hover, highlighted, selection, pieceStyle, uiScale } = useViewer();
  const { sizes, unit } = pattern;

  /** One size of every piece is filled. */
  const filled = useMemo(() => {
    const first = new Map<number, string>();
    for (const { pieceIndex, key } of shown) if (!first.has(pieceIndex)) first.set(pieceIndex, key);
    return new Set(first.values());
  }, [shown]);

  // Hovering shows one size, and both sides of a seam.
  const active = hover ? [...highlighted, { ...targetOf(hover), size: hover.size }] : highlighted;
  const textHeight = unit === 'inch' ? 0.25 : 6;
  const graded = options.grading && sizes.length > 1;

  return (
    <>
      {shown.map((snapshot) => {
        const { key, piece, pieceIndex, size } = snapshot;
        const { fill, stroke, opacity } = pieceStyle?.(piece, { pieceIndex, size }) ?? {};
        return (
          <PieceDrawing
            key={key}
            snapshot={snapshot}
            options={options}
            stroke={stroke ?? (graded ? sizeColor(size, sizes) : THEME.ink)}
            fill={filled.has(key) ? (fill ?? THEME.piece) : 'none'}
            opacity={opacity}
            uiScale={uiScale}
            textHeight={textHeight}
            active={marksFor(active, snapshot)}
            selected={marksFor(selection, snapshot)}
          />
        );
      })}
      {shown.map(({ key, boundary }) =>
        filled.has(key) ? (
          <path key={key} d={boundary} fill="none" pointerEvents="fill" {...hitProps(key, 'piece')} />
        ) : null,
      )}
      {shown.map((s) => (
        <LineHits key={s.key} snapshot={s} options={options} textHeight={textHeight} />
      ))}
      {shown.map((s) => (
        <PointHits key={s.key} snapshot={s} options={options} uiScale={uiScale} />
      ))}
    </>
  );
}

/** What the options leave of a piece. */
function visible({ contours, points, annotations, stitches }: PreparedSnapshot, options: DisplayOptions) {
  return {
    contours: contours.filter((c) => options[CONTOUR_OPTION[c.type]]),
    points: points.filter((p) => options[POINT_OPTION[p.type]]),
    annotations: options.annotations ? annotations : [],
    stitches: stitches.filter((s) => (s.kind === 'seam' ? options.sewing : options.topstitching)),
  };
}

function PointMarker({ point, uiScale, color, large }: PointMarkerProps) {
  const { type, x, y } = point;
  const r = (large ? 5 : 3.5) / uiScale;
  const line = { stroke: color, strokeWidth: 1.4 / uiScale, fill: 'none' };
  switch (type) {
    case 'notch':
      return <circle cx={x} cy={y} r={r} {...line} />;
    case 'drillHole': {
      const c = r * 1.5;
      return (
        <g {...line}>
          <circle cx={x} cy={y} r={r} />
          <path d={`M ${x - c} ${y} H ${x + c} M ${x} ${y - c} V ${y + c}`} />
        </g>
      );
    }
    case 'turnPoint':
      return <rect x={x - r * 0.8} y={y - r * 0.8} width={r * 1.6} height={r * 1.6} fill={color} />;
    case 'curvePoint':
      return <circle cx={x} cy={y} r={r * 0.6} fill={color} />;
  }
}

interface PointMarkerProps {
  point: PreparedPoint;
  uiScale: number;
  color: string;
  large: boolean;
}

function textProps({ position, rotation, height }: TextAnnotation, textHeight: number) {
  const transform = [
    ...(position ? [`translate(${position.x} ${-position.y})`] : []),
    ...(rotation ? [`rotate(${-rotation})`] : []),
  ].join(' ');
  return { transform: transform || undefined, fontSize: height ?? textHeight, fontFamily: 'Verdana, sans-serif' };
}

const stitchKey = ({ kind, index, side }: PreparedStitch): string => `${kind} ${index} ${side ?? ''}`;

/**
 * Dots for what the document states, dashes for seams that were computed or estimated. The strokes do
 * not scale, so these are pixels; round caps make a dot of the tiny dash.
 */
const stitchDash = ({ source = 'authored' }: PreparedStitch) =>
  source === 'authored'
    ? { strokeDasharray: '0.1 5', strokeLinecap: 'round' as const }
    : { strokeDasharray: '6 5', strokeLinecap: 'butt' as const };

interface PieceDrawingProps {
  snapshot: PreparedSnapshot;
  options: DisplayOptions;
  stroke: string;
  fill: string;
  opacity?: number;
  uiScale: number;
  textHeight: number;
  /** Hovered, highlighted and selected elements, from `marksFor`. */
  active: string;
  selected: string;
}

const PieceDrawing = memo(function PieceDrawing(props: PieceDrawingProps) {
  const { snapshot, options, stroke, fill, opacity, uiScale, textHeight } = props;
  const { contours, points, annotations, stitches } = visible(snapshot, options);
  const isActive = readMarks(props.active);
  const isSelected = readMarks(props.selected);
  const isMarked: typeof isActive = (type, index) => isActive(type, index) || isSelected(type, index);
  const line = { fill: 'none', vectorEffect: 'non-scaling-stroke' as const };

  const pieceMarked = isMarked('piece');
  const boundaryWidth = isMarked('boundary') || isSelected('piece') ? 2.75 : 1.5;
  return (
    <g pointerEvents="none" opacity={opacity}>
      <path
        d={snapshot.boundary}
        fill={fill}
        stroke={pieceMarked || isMarked('boundary') ? THEME.accent : stroke}
        strokeWidth={boundaryWidth}
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
      {pieceMarked && fill !== 'none' && <path d={snapshot.boundary} fill={ACCENT_FILL} />}
      {contours.map(({ type, index, d }) => {
        const marked = isMarked(type, index);
        const { stroke: color, dashArray } = ELEMENT_STYLES[type];
        return (
          <path
            key={`${type} ${index}`}
            d={d}
            {...line}
            stroke={marked ? THEME.accent : color}
            strokeWidth={marked ? 2.75 : 1.2}
            strokeDasharray={dashArray}
          />
        );
      })}
      {stitches.map((s) => {
        const marked = isMarked(s.kind, s.index);
        return (
          <path
            key={stitchKey(s)}
            data-source={s.source}
            d={s.d}
            {...line}
            {...stitchDash(s)}
            stroke={marked ? THEME.accent : ELEMENT_STYLES[s.kind].stroke}
            strokeWidth={marked ? 3.25 : 2}
          />
        );
      })}
      {annotations.map(({ index, annotation }) => (
        <text
          key={index}
          {...textProps(annotation, textHeight)}
          fill={isMarked('annotation', index) ? THEME.accent : ELEMENT_STYLES.annotation.stroke}
        >
          {annotation.text}
        </text>
      ))}
      {points.map((p) => {
        const marked = isMarked(p.type, p.index);
        const color = marked ? THEME.accent : ELEMENT_STYLES[p.type].stroke;
        return <PointMarker key={`${p.type} ${p.index}`} point={p} uiScale={uiScale} color={color} large={marked} />;
      })}
    </g>
  );
});

interface HitsProps {
  snapshot: PreparedSnapshot;
  options: DisplayOptions;
}

const LineHits = memo(function LineHits({ snapshot, options, textHeight }: HitsProps & { textHeight: number }) {
  const { key, boundary } = snapshot;
  const { contours, annotations, stitches } = visible(snapshot, options);
  return (
    <g stroke="transparent" strokeWidth={10} fill="none" pointerEvents="stroke">
      {annotations.map(({ index, annotation }) => (
        <text
          key={index}
          {...textProps(annotation, textHeight)}
          stroke="none"
          fill="transparent"
          pointerEvents="fill"
          {...hitProps(key, 'annotation', index)}
        >
          {annotation.text}
        </text>
      ))}
      {contours.map(({ type, index, d }) => (
        <path key={`${type} ${index}`} d={d} vectorEffect="non-scaling-stroke" {...hitProps(key, type, index)} />
      ))}
      <path d={boundary} vectorEffect="non-scaling-stroke" {...hitProps(key, 'boundary')} />
      {stitches.map((s) => (
        <path
          key={stitchKey(s)}
          d={s.d}
          vectorEffect="non-scaling-stroke"
          {...hitProps(key, s.kind, s.index, s.side)}
        />
      ))}
    </g>
  );
});

const PointHits = memo(function PointHits({ snapshot, options, uiScale }: HitsProps & { uiScale: number }) {
  const { points } = visible(snapshot, options);
  return (
    <g fill="transparent">
      {points.map(({ type, index, x, y }) => (
        <circle key={`${type} ${index}`} cx={x} cy={y} r={8 / uiScale} {...hitProps(snapshot.key, type, index)} />
      ))}
    </g>
  );
});
