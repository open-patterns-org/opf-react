import { MeasureLayer, PatternCanvas, PiecesLayer, Tooltip, useCamera, useViewer } from '@open-patterns/opf-react';
import { tee } from '../patterns/tee';

function Toolbar() {
  const { fit, measureMode, setMeasureMode } = useViewer();
  const { camera } = useCamera();
  return (
    <div className="toolbar" role="toolbar" aria-label="View">
      <button type="button" onClick={() => fit()}>
        Fit
      </button>
      <button type="button" aria-pressed={measureMode} onClick={() => setMeasureMode(!measureMode)}>
        Ruler
      </button>
      <output>{camera.scale.toFixed(2)} px/mm</output>
    </div>
  );
}

export default function OwnViewer() {
  return (
    <PatternCanvas
      data={tee}
      captureScroll="focused"
      overlay={
        <>
          <Toolbar />
          <Tooltip>{(info) => info.pieceName}</Tooltip>
        </>
      }
    >
      <PiecesLayer />
      <MeasureLayer />
    </PatternCanvas>
  );
}
