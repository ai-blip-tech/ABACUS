import { Group, Matrix4, Object3D, Quaternion, Vector3 } from "three";

export const phoneLiftMs = 820;
// Frame at the centre of the case: X across the screen, Y up, Z toward the rear cameras.
// Calibrated on Female Adult 01 for the 154 × 74 mm handset.
const gripWrist = new Vector3(-0.12157, -0.09213, -0.03855);
const gripBasis = new Quaternion().setFromRotationMatrix(new Matrix4().set(
  0.0858, 0.9633, -0.2544, 0,
  0.8519, 0.0616,  0.5202, 0,
  0.5167,-0.2614, -0.8153, 0,
  0,      0,       0,      1,
)).normalize();

// Base spread, knuckle flexion, middle and distal flexion, and thumb/finger roll (radians).
const fingerPose = [
  [-0.5887, 0.3214, 0.5400, 0.0368, 0.5102], // thumb under the bezel
  [0.0316, 0.1756, 0.7568, 0.4316, 0.2400], // index around the upper corner
  [-0.1190, 0.2849, 1.0555, 0.3886, -0.2400], // middle on the back
  [-0.4096, 0.4995, 0.9098, 0.5630, -0.2375], // ring on the back
  [0.1254, 0.5229, 0.6659, 0.9198, 0.1962], // little finger supporting the back
];
const xAxis = new Vector3(1, 0, 0), yAxis = new Vector3(0, 1, 0), zAxis = new Vector3(0, 0, 1);

const ease = (value: number) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

export function visitorIdle(scene: Group) {
  const bone = (name: string) => scene.getObjectByName("Bip01_" + name)!;
  const chest = bone("Spine2"),
    head = bone("Head");
  const arms = (["R", "L"] as const).map((side) => {
    const upper = bone(side + "_UpperArm"),
      fore = bone(side + "_Forearm");
    const sign = side === "R" ? -1 : 1;
    return {
      sign,
      upper,
      fore,
      hand: bone(side + "_Hand"),
      shoulder: new Vector3(),
      upperLength: fore.position.length(),
      foreLength: bone(side + "_Hand").position.length(),
      wristOffset: gripWrist.clone().multiply(new Vector3(-sign, 1, 1)),
      // Mirror in the case's X plane and the rig's local Z plane.
      orientation: side === "R" ? gripBasis : new Quaternion(
        gripBasis.z, gripBasis.w, gripBasis.x, gripBasis.y,
      ),
    };
  });
  const phoneMount = new Group();
  scene.add(phoneMount);
  const grips = arms.flatMap(({ sign }) => fingerPose.flatMap(([spread, base, middle, tip, roll], digit) => {
    const side = sign < 0 ? "R" : "L";
    const mirror = -sign;
    return ["", "1", "2"].map((segment, index) => {
      const joint = bone(side + "_Finger" + digit + segment);
      const pose = joint.quaternion.clone();
      if (!index) {
        pose.multiply(new Quaternion().setFromAxisAngle(yAxis, spread * mirror))
          .multiply(new Quaternion().setFromAxisAngle(zAxis, base))
          .multiply(new Quaternion().setFromAxisAngle(xAxis, roll * mirror));
      } else pose.multiply(new Quaternion().setFromAxisAngle(zAxis, index === 1 ? middle : tip));
      return { joint, pose };
    });
  }));
  const joints = [
    chest,
    head,
    ...arms.flatMap(({ upper, fore, hand }) => [upper, fore, hand]),
  ];
  const base = joints.map(() => new Quaternion());
  const world = new Quaternion(),
    parent = new Quaternion(),
    turn = new Quaternion();
  const casePose = phoneMount.quaternion;
  const wristPose = new Quaternion();
  const center = new Vector3(),
    wrist = new Vector3(),
    direction = new Vector3();
  const pole = new Vector3(),
    elbow = new Vector3(),
    aimDirection = new Vector3(),
    axis = new Vector3();
  let current: "dance" | "phone" | null = null,
    started = 0,
    applied = false;

  function aim(joint: Object3D, toward: Vector3) {
    joint.parent!.getWorldQuaternion(parent).invert();
    aimDirection
      .copy(toward)
      .normalize()
      .applyQuaternion(world)
      .applyQuaternion(parent);
    axis.copy(xAxis).applyQuaternion(joint.quaternion);
    joint.quaternion.premultiply(turn.setFromUnitVectors(axis, aimDirection));
  }

  function tilt(joint: Object3D, about: Vector3, angle: number) {
    joint.parent!.getWorldQuaternion(parent).invert();
    axis.copy(about).applyQuaternion(world).applyQuaternion(parent);
    joint.quaternion.premultiply(turn.setFromAxisAngle(axis, angle));
  }

  return {
    phoneMount,
    start(now: number) {
      current = "dance";
      started = now;
    },
    takePhone(now: number) {
      current = "phone";
      started = now;
    },
    stop() {
      current = null;
    },
    restore() {
      if (applied) joints.forEach((joint, i) => joint.quaternion.copy(base[i]));
      applied = false;
    },
    animate(now: number) {
      joints.forEach((joint, i) => base[i].copy(joint.quaternion));
      scene.getWorldQuaternion(world);
      applied = true;
      if (current === "dance") {
        const t = Math.min(1, (now - started) / 4800);
        const beat = Math.sin(6 * Math.PI * t) * ease(Math.min(t, 1 - t) * 6);
        tilt(chest, zAxis, 0.17 * beat);
        tilt(head, yAxis, 0.25 * beat);
        if (t === 1) current = null;
      }
      const lift =
        current === "phone" ? ease((now - started) / phoneLiftMs) : 0;
      for (const arm of arms)
        scene.worldToLocal(arm.upper.getWorldPosition(arm.shoulder));
      center.addVectors(arms[0].shoulder, arms[1].shoulder).multiplyScalar(0.5);
      center.y += -0.21 + 0.35 * lift;
      center.z += 0.28 + 0.067 * lift;
      phoneMount.position.copy(center);
      casePose.setFromAxisAngle(xAxis, 0.60 * (1 - lift));
      for (const arm of arms) {
        // Solve both wrists against opposite ends of the same rigid case.
        wrist
          .copy(arm.wristOffset)
          .applyQuaternion(casePose)
          .add(center);
        direction.subVectors(wrist, arm.shoulder);
        const a = arm.upperLength,
          b = arm.foreLength;
        const d = Math.max(
          Math.abs(a - b) + 1e-5,
          Math.min(direction.length(), a + b - 1e-5),
        );
        direction.normalize();
        pole.set(arm.sign * 0.65, -1, -0.1);
        pole.addScaledVector(direction, -pole.dot(direction)).normalize();
        const along = (a * a - b * b + d * d) / (2 * d);
        elbow
          .copy(direction)
          .multiplyScalar(along)
          .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
        aim(arm.upper, elbow);
        elbow.add(arm.shoulder);
        aim(arm.fore, direction.subVectors(wrist, elbow));
        arm.hand.parent!.getWorldQuaternion(parent).invert();
        arm.hand.quaternion.copy(
          wristPose.copy(casePose).multiply(arm.orientation).premultiply(world).premultiply(parent),
        );
      }
      for (const { joint, pose } of grips) joint.quaternion.copy(pose);
      return current !== null;
    },
  };
}
