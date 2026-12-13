import test from 'node:test';
import assert from 'node:assert/strict';
import { bindWalkLook } from '../src/walk-look.ts';

test('ignore only the initial pointer-lock warp and keep real motion on every capture', () => {
  const doc = new EventTarget();
  const canvas = Object.assign(new EventTarget(), {
    ownerDocument: doc, focus() {}, setPointerCapture() {},
    requestPointerLock() {
      doc.pointerLockElement = canvas;
      doc.dispatchEvent(new Event('pointerlockchange'));
    },
  });
  doc.exitPointerLock = () => {
    doc.pointerLockElement = null;
    doc.dispatchEvent(new Event('pointerlockchange'));
  };
  const events = new AbortController();
  const turns = [];
  const hits = [];
  const release = bindWalkLook(canvas, events.signal, (...args) => turns.push(args), () => {},
    (x,y,locked)=>{ hits.push({x,y,locked});return locked; });
  function capture() {
    for (const type of ['pointerdown','pointerup']) {
      canvas.dispatchEvent(Object.assign(new Event(type), {
        pointerType:'mouse', pointerId:1, button:0, clientX:640, clientY:543,
      }));
    }
  }
  const move = (movementX, movementY) =>
    doc.dispatchEvent(Object.assign(new Event('mousemove'), {movementX, movementY}));

  capture();
  move(0,0);
  move(-640,-543);
  assert.equal(turns.length, 0);
  capture();
  assert.deepEqual(hits.map(hit=>hit.locked),[false,true]);
  assert.equal(doc.pointerLockElement,canvas,'interacting under the crosshair keeps mouse look active');
  move(150,-60);
  move(-640,-543);
  assert.deepEqual(turns, [[.375,.15],[-1.6,543*.0025]]);
  release();
  move(50,50);
  capture();
  move(-640,-540);
  assert.equal(turns.length, 3);
  assert.deepEqual(turns.at(-1), [-1.6,1.35]);
  events.abort();
  assert.equal(doc.pointerLockElement, null);
});
