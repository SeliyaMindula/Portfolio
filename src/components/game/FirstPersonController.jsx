import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { moveWithCollisions } from "./engine/collision";
import { findTarget, forwardFromYaw } from "./engine/interaction";
import { useGame } from "./GameContext";
import { EYE_HEIGHT, PLAYER_RADIUS, roomAt } from "./world/layout";

const WALK_SPEED = 3.4;
const SPRINT_SPEED = 6.2;
const TURN_SPEED = 2.2;
const MAX_PITCH = 1.2;
const MOUSE_SCALE = 0.0022;
const TOUCH_SCALE = 0.0045;
const PROBE_INTERVAL = 1 / 15;

const isTyping = (target) => target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);

/**
 * Keyboard + mouse (pointer lock) + touch first-person movement.
 * All per-frame state lives in refs; the HUD learns about targets and the
 * current zone through the shared store, at a throttled rate.
 */
const FirstPersonController = ({ stations, colliders, blockers, phaseRef, inputRef, playerRef, settingsRef }) => {
  const { camera, gl } = useThree();
  const { store, reducedMotion } = useGame();
  const keys = useRef(new Set());
  const velocity = useRef({ x: 0, z: 0 });
  const bob = useRef(0);
  const probeTimer = useRef(0);

  useEffect(() => {
    camera.rotation.order = "YXZ";
    const p = playerRef.current;
    camera.position.set(p.x, EYE_HEIGHT, p.z);
    camera.rotation.set(p.pitch, p.yaw, 0);
  }, [camera, playerRef]);

  useEffect(() => {
    const pressed = keys.current;
    const onKeyDown = (event) => {
      if (isTyping(event.target)) return;
      pressed.add(event.code);
      if (phaseRef.current === "playing" && /^(Arrow|Space)/.test(event.code)) event.preventDefault();
    };
    const onKeyUp = (event) => pressed.delete(event.code);
    const onBlur = () => pressed.clear();
    const onMouseMove = (event) => {
      if (document.pointerLockElement !== gl.domElement || phaseRef.current !== "playing") return;
      // Some browsers report a huge jump on the first event after locking.
      if (Math.abs(event.movementX) > 400 || Math.abs(event.movementY) > 400) return;
      const { sensitivity, invertY } = settingsRef.current;
      const p = playerRef.current;
      p.yaw -= event.movementX * MOUSE_SCALE * sensitivity;
      p.pitch -= event.movementY * MOUSE_SCALE * sensitivity * (invertY ? -1 : 1);
      p.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, p.pitch));
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("mousemove", onMouseMove);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("mousemove", onMouseMove);
    };
  }, [gl, phaseRef, playerRef, settingsRef]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const p = playerRef.current;
    const input = inputRef.current;
    const phase = phaseRef.current;
    const playing = phase === "playing";
    const k = keys.current;

    if (p.teleport) {
      p.x = p.teleport.x;
      p.z = p.teleport.z;
      p.yaw = p.teleport.yaw;
      p.pitch = 0;
      p.teleport = null;
      velocity.current.x = 0;
      velocity.current.z = 0;
      probeTimer.current = PROBE_INTERVAL;
    }

    let forward = 0;
    let strafe = 0;
    let turn = 0;
    if (playing) {
      if (input.lookX || input.lookY) {
        const { sensitivity, invertY } = settingsRef.current;
        p.yaw -= input.lookX * TOUCH_SCALE * sensitivity;
        p.pitch -= input.lookY * TOUCH_SCALE * sensitivity * (invertY ? -1 : 1);
        p.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, p.pitch));
      }
      if (k.has("KeyW") || k.has("ArrowUp")) forward += 1;
      if (k.has("KeyS") || k.has("ArrowDown")) forward -= 1;
      if (k.has("KeyD")) strafe += 1;
      if (k.has("KeyA")) strafe -= 1;
      if (k.has("ArrowLeft")) turn += 1;
      if (k.has("ArrowRight")) turn -= 1;
      forward += input.moveY;
      strafe += input.moveX;
    }
    input.lookX = 0;
    input.lookY = 0;

    p.yaw += turn * TURN_SPEED * dt;
    const magnitude = Math.hypot(forward, strafe);
    if (magnitude > 1) {
      forward /= magnitude;
      strafe /= magnitude;
    }

    const sprinting = playing && (k.has("ShiftLeft") || k.has("ShiftRight") || input.sprint);
    const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;
    const dir = forwardFromYaw(p.yaw);
    const targetX = (dir.x * forward - dir.z * strafe) * speed;
    const targetZ = (dir.z * forward + dir.x * strafe) * speed;
    const blend = 1 - Math.exp(-dt * 10);
    const v = velocity.current;
    v.x += (targetX - v.x) * blend;
    v.z += (targetZ - v.z) * blend;

    if (Math.abs(v.x) + Math.abs(v.z) > 1e-4) {
      const next = moveWithCollisions(p.x, p.z, v.x * dt, v.z * dt, PLAYER_RADIUS, colliders);
      p.x = next.x;
      p.z = next.z;
    }

    const moving = Math.hypot(v.x, v.z);
    let bobY = 0;
    if (!reducedMotion && moving > 0.3) {
      bob.current += dt * (4 + moving * 1.6);
      bobY = Math.sin(bob.current) * 0.03 * Math.min(1, moving / WALK_SPEED);
    }

    // Slow idle sway behind the briefing card.
    const sway = phase === "briefing" && !reducedMotion ? Math.sin(state.clock.elapsedTime * 0.25) * 0.2 : 0;
    camera.position.set(p.x, EYE_HEIGHT + bobY, p.z);
    camera.rotation.set(p.pitch, p.yaw + sway, 0);

    probeTimer.current += dt;
    if (probeTimer.current >= PROBE_INTERVAL) {
      probeTimer.current = 0;
      const target = playing ? findTarget(stations, p.x, p.z, p.yaw, blockers) : null;
      const room = roomAt(p.x, p.z);
      store.set({ targetId: target ? target.id : null, zone: room ? room.id : store.get().zone });
    }
  });

  return null;
};

export default FirstPersonController;
