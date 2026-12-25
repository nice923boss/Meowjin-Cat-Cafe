// Wraps sculpted arrays into skinned three.js meshes that share one skeleton.
import * as THREE from 'three';
import { PARENT } from './sculpt.js';
import { makeFurMaterial, makeSkinMaterial, makePartsMaterial, makeEyeMaterial } from './furMaterial.js';

const attr = (g, n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(a, s));


export class CatModel {
  constructor(data, breed) {
    this.breed = breed; this.data = data;
    const J = data.J, bones = J.map((_, i) => { const b = new THREE.Bone(); b.name = 'b' + i; return b; });
    this.rest = J.map((j, i) => { const p = PARENT[i]; return p < 0 ? new THREE.Vector3(...j) : new THREE.Vector3(j[0] - J[p][0], j[1] - J[p][1], j[2] - J[p][2]); });
    bones.forEach((b, i) => { b.position.copy(this.rest[i]); if (PARENT[i] >= 0) bones[PARENT[i]].add(b); });
    this.bones = bones;
    this.group = new THREE.Group();
    this.group.add(bones[0]);
    this.group.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(bones);
    this.uniforms = { uShells: { value: 16 }, uPet: { value: new THREE.Vector4(0, 0, 0, 0) }, uPetDir: { value: new THREE.Vector3(0, 0, -1) }, uPupil: { value: 0.35 } };

    const B = data.body, body = new THREE.BufferGeometry();
    attr(body, 'position', B.position, 3); attr(body, 'normal', B.normal, 3); attr(body, 'aTip', B.tip, 3); attr(body, 'aRoot', B.root, 3); attr(body, 'aFur', B.fur, 4);
    attr(body, 'skinIndex', B.skinIndex, 4); attr(body, 'skinWeight', B.skinWeight, 4); body.setIndex(new THREE.BufferAttribute(B.index, 1));
    this.skin = this.mesh(body, makeSkinMaterial(breed)); this.skin.castShadow = true; this.skin.receiveShadow = true;
    if (!breed.wrinkle) {
      const fg = new THREE.InstancedBufferGeometry();
      for (const k in body.attributes) fg.setAttribute(k, body.attributes[k]);
      fg.setIndex(body.index); fg.instanceCount = 16;
      this.fur = this.mesh(fg, makeFurMaterial(breed, this.uniforms)); this.fur.receiveShadow = true; this.fur.renderOrder = 2;
    }
    const P = data.parts, pg = new THREE.BufferGeometry();
    attr(pg, 'position', P.position, 3); attr(pg, 'normal', P.normal, 3); attr(pg, 'color', P.color, 3); attr(pg, 'aMat', P.mat, 3);
    attr(pg, 'skinIndex', P.skinIndex, 4); attr(pg, 'skinWeight', P.skinWeight, 4); pg.setIndex(new THREE.BufferAttribute(P.index, 1));

    this.parts = this.mesh(pg, makePartsMaterial()); this.parts.castShadow = !!(breed.cape || breed.horns);
    const E = data.eyes, eg = new THREE.BufferGeometry();
    attr(eg, 'position', E.position, 3); attr(eg, 'normal', E.normal, 3); attr(eg, 'aDir', E.dir, 4);
    attr(eg, 'skinIndex', E.skinIndex, 4); attr(eg, 'skinWeight', E.skinWeight, 4); eg.setIndex(new THREE.BufferAttribute(E.index, 1));
    this.eyes = this.mesh(eg, makeEyeMaterial(breed, this.uniforms));
    this.setShells(16);
  }
  mesh(geo, mat) {
    const m = new THREE.SkinnedMesh(geo, mat);
    m.bind(this.skeleton, new THREE.Matrix4()); m.frustumCulled = false; this.group.add(m);
    return m;
  }
  setShells(n) {
    if (!this.fur) return;
    this.fur.visible = n > 0; if (n > 0) { this.fur.geometry.instanceCount = n; this.uniforms.uShells.value = n; }
  }
}
