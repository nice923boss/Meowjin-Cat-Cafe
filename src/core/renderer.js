// WebGL context and renderer. The drawing buffer has no alpha channel on purpose: fur writes strand
// coverage into alpha, and three's default (alpha: true) canvas would let the page shine through it.
import * as THREE from 'three';

export function createRenderer({ antialias = true } = {}) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: false, antialias, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!context) return null;
  const r = new THREE.WebGLRenderer({ canvas, context, antialias, alpha: false });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
  return r;
}
