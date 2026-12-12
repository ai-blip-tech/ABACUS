import {useLayoutEffect, useRef} from 'react';
import {useThree} from '@react-three/fiber';
import {MathUtils, Plane, Raycaster, Vector2, Vector3, type Group, type Object3D} from 'three';
import type {CaliaOrbitRef} from './calia-modular-sofa-drag';
import type {SaloniPart} from './saloni-configurator-scene';

export type SaloniHeadboardInteraction = {
 panels: readonly SaloniPart[];
 fixedPanelId?: string;
 attachments?: ReadonlyMap<string, SaloniPart>;
 selected?: string;
 onSelect: (id?: string) => void;
 onMove: (from: number, to: number) => void;
 onRemove: (id: string) => void;
};

type PanelPosition = {group: Object3D; attachment?: Object3D; width: number; x: number};
type Drag = {
 id: string;
 pointerId: number;
 pointerType: string;
 clientX: number;
 clientY: number;
 panels: PanelPosition[];
 fixed: number;
 from: number;
 to: number;
 grip: number;
 depth: number;
 moving: boolean;
};

export function SaloniHeadboardDrag({root, interaction, controls, onMoving}: {
 root: Group;
 interaction: SaloniHeadboardInteraction;
 controls: CaliaOrbitRef;
 onMoving: (moving: boolean) => void;
}) {
 const {camera, gl, invalidate} = useThree();
 const canvas = gl.domElement;
 const latest = useRef(interaction);
 latest.current = interaction;

 useLayoutEffect(() => {
  const view = canvas.ownerDocument.defaultView;
  if (!view) return;
  const ray = new Raycaster();
  const pointer = new Vector2();
  const hit = new Vector3();
  const plane = new Plane(new Vector3(0, 0, 1));
  let drag: Drag | undefined;

  function aim(event: PointerEvent) {
   const rect = canvas.getBoundingClientRect();
   pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
   ray.setFromCamera(pointer, camera);
  }

  function pickPanel() {
   let picked = ray.intersectObject(root, true)[0]?.object;
   while (picked?.parent && picked.parent !== root) picked = picked.parent;
   if (!picked) return -1;
   const {panels, fixedPanelId, attachments} = latest.current;
   return panels.findIndex(panel => panel.id !== fixedPanelId &&
    (panel.id === picked?.name || attachments?.get(panel.id)?.id === picked?.name));
  }

  function start(event: PointerEvent) {
   if (drag || !event.isPrimary || event.button !== 0) return;
   aim(event);
   const from = pickPanel();
   if (from < 0) {
    latest.current.onSelect();
    return;
   }
   const {panels, fixedPanelId, attachments} = latest.current;
   const positions = panels.flatMap(panel => {
    const group = root.getObjectByName(panel.id);
    const riser = attachments?.get(panel.id);
    return group ? [{group, attachment: riser && root.getObjectByName(riser.id),
     width: panel.geometry.dimensions[0] / 1000, x: group.position.x}] : [];
   });
   if (positions.length !== latest.current.panels.length) return;
   const panel = positions[from];
   const depth = panel.group.position.z;
   plane.constant = -depth;
   if (!ray.ray.intersectPlane(plane, hit)) return;
   drag = {
    id: latest.current.panels[from].id, pointerId: event.pointerId, pointerType: event.pointerType,
    clientX: event.clientX, clientY: event.clientY,
    panels: positions, fixed: panels.findIndex(item => item.id === fixedPanelId), from, to: from, grip: panel.x - hit.x, depth, moving: false,
   };
   if (controls.current) controls.current.enabled = false;
   canvas.setPointerCapture(event.pointerId);
   event.preventDefault();
   event.stopImmediatePropagation();
  }

  function preview(event: PointerEvent) {
   aim(event);
   if (!drag) {
    if (event.target === canvas && event.pointerType === 'mouse' && event.buttons === 0) {
     canvas.style.cursor = pickPanel() >= 0 ? 'grab' : '';
    }
    return;
   }
   if (event.pointerId !== drag.pointerId) return;
   if (event.pointerType === 'mouse' && (event.buttons & 1) === 0) {
    finish(true);
    return;
   }
   if (!ray.ray.intersectPlane(plane, hit)) return;
   if (!drag.moving) {
    if (drag.panels.length < 2 || Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) < 4) return;
    drag.moving = true;
    canvas.style.cursor = 'grabbing';
    onMoving(true);
   }

   const first = drag.panels[0];
   const last = drag.panels[drag.panels.length - 1];
   const anchor = drag.panels[drag.fixed];
   const moving = drag.panels[drag.from];
   const x = hit.x + drag.grip;
   let edge = first.x - first.width / 2;
   let right = last.x + last.width / 2;
   const row = drag.panels.filter(panel => panel !== moving);
   drag.to = row.filter(panel => panel.x < x).length;
   row.splice(drag.to, 0, moving);
   if (anchor) {
    const anchorIndex = row.indexOf(anchor);
    edge = anchor.x - anchor.width / 2 - row.slice(0, anchorIndex).reduce((sum, panel) => sum + panel.width, 0);
    right = edge + row.reduce((sum, panel) => sum + panel.width, 0);
   }
   const left = edge;
   for (const panel of row) {
    placePanel(panel, edge + panel.width / 2);
    edge += panel.width;
   }
   const depth = drag.depth + (camera.position.z >= drag.depth ? .16 : -.16);
   placePanel(moving, MathUtils.clamp(x, left + moving.width / 2, right - moving.width / 2), depth);
   root.updateMatrixWorld(true);
   invalidate();
  }

  function placePanel(panel: PanelPosition, x: number, z = panel.group.position.z) {
   panel.group.position.x = x;
   panel.group.position.z = z;
   if (panel.attachment) {
    panel.attachment.position.x = x;
    panel.attachment.position.z = z;
   }
  }

  function finish(commit: boolean) {
   const current = drag;
   if (!current) return;
   drag = undefined;
   if (canvas.hasPointerCapture(current.pointerId)) canvas.releasePointerCapture(current.pointerId);
   if (controls.current) controls.current.enabled = true;
   canvas.style.cursor = '';
   if (current.moving) {
    for (const panel of current.panels) placePanel(panel, panel.x, current.depth);
    root.updateMatrixWorld(true);
    onMoving(false);
    invalidate();
   }
   if (!commit) return;
   if (current.from === current.to) latest.current.onSelect(current.id);
   else latest.current.onMove(current.from, current.to);
  }

  function release(event: PointerEvent) {
   if (event.pointerId === drag?.pointerId && event.button === 0) finish(true);
  }

  function releaseMouse(event: MouseEvent) {
   if (drag?.pointerType === 'mouse' && event.button === 0) finish(true);
  }

  function cancel(event: PointerEvent) {
   if (event.pointerId === drag?.pointerId) finish(false);
  }

  function blur() {
   finish(false);
   canvas.style.cursor = '';
  }

  function leave() {
   if (!drag) canvas.style.cursor = '';
  }

  function key(event: KeyboardEvent) {
   if (!drag || !['Escape', 'Delete', 'Backspace'].includes(event.key)) return;
   event.preventDefault();
   if (event.key === 'Escape') {
    finish(false);
    latest.current.onSelect();
   }
  }

  canvas.addEventListener('pointerdown', start, true);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);
  view.addEventListener('pointermove', preview, true);
  view.addEventListener('pointerup', release, true);
  view.addEventListener('mouseup', releaseMouse, true);
  view.addEventListener('blur', blur);
  view.addEventListener('keydown', key, true);
  return () => {
   blur();
   canvas.removeEventListener('pointerdown', start, true);
   canvas.removeEventListener('pointerleave', leave);
   canvas.removeEventListener('pointercancel', cancel);
   canvas.removeEventListener('lostpointercapture', cancel);
   view.removeEventListener('pointermove', preview, true);
   view.removeEventListener('pointerup', release, true);
   view.removeEventListener('mouseup', releaseMouse, true);
   view.removeEventListener('blur', blur);
   view.removeEventListener('keydown', key, true);
  };
 }, [camera, canvas, controls, invalidate, onMoving, root]);

 return null;
}
