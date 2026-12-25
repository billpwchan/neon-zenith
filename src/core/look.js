// Things of one kind share one material, and so one shader. What sets them apart (a colour, how rough, which picture) is
// kept on each mesh as userData.look and handed over as it is drawn. Written into the material instead, every sign in the
// street had a shader of its own: 286 to build where 78 differ, and Direct3D takes most of half a minute over that.
import { NodeUpdateType } from 'three/webgpu';
import { uniform, texture, uv } from 'three/tsl';

export const own = (key, first) => uniform(first[key]).onObjectUpdate(({ object }) => object.userData.look[key]);
export function ownMap(key, first) {
  const t = texture(first.maps[key], uv()), { update } = t;
  t.update = ({ object }) => { t.value = object.userData.look.maps[key]; update.call(t); };
  // three sets a texture's updateType back to "none" as it builds it, unless the picture has a matrix of its own
  Object.defineProperty(t, 'updateType', { get: () => NodeUpdateType.OBJECT, set() {} });
  return t;
}
