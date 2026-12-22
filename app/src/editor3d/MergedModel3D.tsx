import React, { useEffect, useMemo } from 'react';
import { mergeParts } from '../core/compiler3d/mergeParts';

/** Draws `model` with one mesh per opaque material. Memoize `model`, because a new one is merged again. */
export const MergedModel3D: React.FC<{ model: React.ReactNode }> = ({ model }) => {
  const merged = useMemo(() => mergeParts(model), [model]);
  useEffect(() => merged.dispose, [merged]);

  return (
    <>
      {merged.parts.map((part) => (
        <mesh key={part.geometry.uuid} {...part} matrixAutoUpdate={false} />
      ))}
      {merged.lights.map(({ matrix, element }, i) => (
        <group key={i} matrix={matrix} matrixAutoUpdate={false}>
          {element}
        </group>
      ))}
    </>
  );
};
