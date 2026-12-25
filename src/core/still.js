// What stands still need not be gone over. For every object, in every pass, three works out every uniform and compares
// every texture again, since a node material might change any of them: about 8 µs each on a fast machine, 1000 times a
// frame, and that was most of a slow processor's frame. Here buildings, signs and the street say that they are still.
// They are gone over when they are first drawn, when they were stirred, and otherwise one in 64 a frame in turn, in
// case something was forgotten. What changes for all of them alike (the time, the camera, the car's lights) is in the
// buffer of the pass (`common` in shared.js), written once.
// Holds on to renderer._nodes.needsRefresh, which is three's own business: look again when three is updated.
import { RenderObjectRefreshType as Refresh } from 'three/webgpu';

let epoch = 0;
// a texture has been replaced: every object may hold the old one, and a frame that uses a destroyed texture is lost
export const wake = () => { epoch++; };
export const still = (mesh) => { mesh.userData.still = 0; return mesh; };
// its instances or its geometry have been written again
export const stir = (mesh) => { mesh.userData.still++; };

export function keepStill(renderer) {
  const nodes = renderer._nodes;
  if (!nodes?.needsRefresh || Refresh?.SHARED === undefined) return;
  const ask = nodes.needsRefresh.bind(nodes);
  nodes.needsRefresh = (ro) => {
    const at = ro.object.userData.still;
    if (at === undefined) return ask(ro);
    const { frameId, renderId } = nodes.nodeFrame;
    if (ro.stillAt !== at || ro.stillEpoch !== epoch || (frameId + ro.object.id) % 64 === 0) {
      ro.stillAt = at;
      ro.stillEpoch = epoch;
      return ask(ro);
    }
    const kind = ro.getMonitor(); // one for all objects that share a shader and the pass's buffer
    if (kind.stillIn === renderId) return Refresh.NONE;
    kind.stillIn = renderId;
    return Refresh.SHARED;
  };
}
