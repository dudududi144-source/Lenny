/* ============================================================
 * WorldFestivalDressing — the festival of the week, made of light
 * (stage 2.2).
 *
 * One place per week (picked by content/seasonJourney from the real
 * LANDMARKS) gets a small festival: six pennant poles, two glowing
 * lanterns, a soft ground wash. Built ONCE at boot for the week's
 * place (the pick changes weekly — a fresh boot dresses the new
 * place), fully static afterwards: zero per-frame work, no intervals,
 * nothing that flashes. The lanterns are warm and slow like every
 * other light in the garden (ETHICS §9).
 *
 * Zero assets — painted materials only, the garden's law.
 * ============================================================ */

import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { mulberry32 } from './worldAcorns';
import { LANDMARKS } from './WorldLayout';
import { terrainHeight } from './WorldRegions';

export interface FestivalDressingHandle {
  dispose(): void;
}

/** The pennant colors — the garden's own festival trio (warm, soft). */
const PENNANT_TINTS = ['#ffd76a', '#f2549a', '#7dffb8'];

export function buildFestivalDressing(scene: Scene, placeId: string | null): FestivalDressingHandle {
  if (!placeId) {
    return { dispose(): void {} };
  }
  const l = LANDMARKS.find((x) => x.id === placeId);
  if (!l) return { dispose(): void {} };

  const root = new TransformNode(`festival-${l.id}`, scene);
  const gy = terrainHeight(l.x, l.z);
  const rng = mulberry32(0xfe571a1 ^ (l.x * 73856093 + l.z * 19349663));

  /* shared materials (built once, disposed once) */
  const poleMat = new StandardMaterial('festival-pole-mat', scene);
  poleMat.diffuseColor = Color3.FromHexString('#8a5a33');
  poleMat.specularColor = Color3.FromHexString('#050505');
  const pennantMats = PENNANT_TINTS.map((hex, i) => {
    const m = new StandardMaterial(`festival-pennant-${i}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.emissiveColor = Color3.FromHexString(hex).scale(0.35);
    m.specularColor = Color3.FromHexString('#050505');
    m.backFaceCulling = false;
    return m;
  });
  const bulbMat = new StandardMaterial('festival-bulb-mat', scene);
  bulbMat.emissiveColor = Color3.FromHexString('#ffe9a6').scale(1.1);
  bulbMat.diffuseColor = Color3.Black();
  bulbMat.specularColor = Color3.Black();
  bulbMat.disableLighting = true;
  const washMat = new StandardMaterial('festival-wash-mat', scene);
  washMat.diffuseColor = Color3.FromHexString('#ffd76a');
  washMat.emissiveColor = Color3.FromHexString('#ffd76a').scale(0.18);
  washMat.specularColor = Color3.Black();
  washMat.alpha = 0.16;

  /* the soft ground wash — the festival glade reads as a PLACE */
  const wash = MeshBuilder.CreateDisc('festival-wash', { radius: l.keep + 1.15, tessellation: 22 }, scene);
  wash.rotation.x = Math.PI / 2;
  wash.position.set(l.x, gy + 0.05, l.z);
  wash.material = washMat;
  wash.isPickable = false;
  wash.parent = root;

  /* six pennant poles around the rim (deterministic angles) */
  const rim = l.keep + 0.85;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng() * 0.5;
    const px = l.x + Math.cos(a) * rim;
    const pz = l.z + Math.sin(a) * rim;
    const py = terrainHeight(px, pz);
    const h = 1.35 + rng() * 0.45;
    const pole = MeshBuilder.CreateCylinder(`festival-pole-${i}`, { diameterTop: 0.03, diameterBottom: 0.06, height: h, tessellation: 5 }, scene);
    pole.position.set(px, py + h / 2, pz);
    pole.material = poleMat;
    pole.isPickable = false;
    pole.parent = root;
    /* one triangle pennant per pole (tessellation 3 = a small flag) */
    const flag = MeshBuilder.CreateDisc(`festival-flag-${i}`, { radius: 0.26, tessellation: 3 }, scene);
    flag.position.set(px, py + h - 0.16, pz);
    flag.rotation.y = rng() * Math.PI * 2;
    flag.rotation.z = Math.PI * 0.28;
    flag.material = pennantMats[i % pennantMats.length];
    flag.isPickable = false;
    flag.parent = root;
  }

  /* two warm lanterns by the rim — the festival is a light, not a task */
  for (let i = 0; i < 2; i++) {
    const a = rng() * Math.PI * 2;
    const lx = l.x + Math.cos(a) * (rim + 0.3);
    const lz = l.z + Math.sin(a) * (rim + 0.3);
    const ly = terrainHeight(lx, lz);
    const post = MeshBuilder.CreateBox(`festival-lantern-${i}`, { width: 0.09, height: 0.5, depth: 0.09 }, scene);
    post.position.set(lx, ly + 0.25, lz);
    post.material = poleMat;
    post.isPickable = false;
    post.parent = root;
    const bulb = MeshBuilder.CreateSphere(`festival-glow-${i}`, { diameter: 0.22, segments: 6 }, scene);
    bulb.position.set(lx, ly + 0.58, lz);
    bulb.material = bulbMat;
    bulb.isPickable = false;
    bulb.parent = root;
  }

  return {
    dispose(): void {
      root.dispose(false, true);
      poleMat.dispose();
      for (const m of pennantMats) m.dispose();
      bulbMat.dispose();
      washMat.dispose();
    },
  };
}
