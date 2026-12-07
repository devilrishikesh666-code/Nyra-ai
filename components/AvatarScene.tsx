"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";

type AvatarProps = {
  speaking: boolean;
  listening: boolean;
  thinking?: boolean;
};

/**
 * Lip-sync + expressions for Nyra.
 *
 * Browser speechSynthesis does not expose an audio stream, so the mouth is
 * driven by a syllable-rate oscillator while `speaking` is true (the same
 * technique used by most browser TTS avatars). The mouth, blinking and
 * expressions are smoothed every frame so nothing snaps open or shut.
 *
 * - VRM model (`/models/nyra.vrm`): drives the real VRM blendshapes
 *   `aa` / `ih` / `ou` for the mouth, `blink` for blinking, plus `happy`
 *   while speaking and `surprised` while listening.
 * - Built-in fallback avatar: a moving jaw, blinking eyes and eyebrows
 *   that rise while listening and lower while thinking.
 */
export default function AvatarScene({ speaking, listening, thinking = false }: AvatarProps) {
  const host = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ speaking, listening, thinking });
  stateRef.current = { speaking, listening, thinking };

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, element.clientWidth / element.clientHeight, 0.1, 100);
    camera.position.set(0, 1.35, 4.8);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(element.clientWidth, element.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    element.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe8efff, 0x28242a, 2.1));
    const key = new THREE.DirectionalLight(0xffffff, 3.2); key.position.set(2, 4, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xa9b8d0, 2.4); rim.position.set(-3, 2, -2); scene.add(rim);

    // Elegant abstract fallback avatar: replace with /models/nyra.vrm for a full anime character.
    const fallback = new THREE.Group();
    const silver = new THREE.MeshStandardMaterial({ color: 0xb9bec8, metalness: 0.72, roughness: 0.28 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x17191e, metalness: 0.35, roughness: 0.5 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xe6c7b9, roughness: 0.72 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 48, 48), skin); head.position.y = 1.45; fallback.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.51, 48, 48, 0, Math.PI * 2, 0, Math.PI * 0.62), dark); hair.position.set(0, 1.56, -0.035); fallback.add(hair);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.72, 8, 24), dark); torso.position.y = 0.55; fallback.add(torso);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.035, 12, 32), silver); collar.position.y = 0.99; collar.rotation.x = Math.PI / 2; fallback.add(collar);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x20232b, metalness: 0.2, roughness: 0.25 });
    const eyes: THREE.Mesh[] = [];
    [-0.17, 0.17].forEach(x => { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 16), eyeMat); eye.position.set(x, 1.48, 0.43); fallback.add(eye); eyes.push(eye); });
    // Jaw / mouth: a small dark lower-lip that drops and opens while speaking.
    const mouthMat = new THREE.MeshStandardMaterial({ color: 0x8a3b46, roughness: 0.55 });
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 16), mouthMat);
    jaw.scale.set(1.5, 0.35, 0.6); jaw.position.set(0, 1.28, 0.42); fallback.add(jaw);
    // Eyebrows: rise while listening (surprised), lower while thinking.
    const browMat = new THREE.MeshStandardMaterial({ color: 0x17191e, roughness: 0.5 });
    const brows: THREE.Mesh[] = [];
    [-0.17, 0.17].forEach(x => { const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.12, 4, 8), browMat); brow.position.set(x, 1.62, 0.44); brow.rotation.z = Math.PI / 2; fallback.add(brow); brows.push(brow); });
    const hairSide = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.7, 6, 16), dark); hairSide.position.set(-0.39, 1.08, 0.12); hairSide.rotation.z = -0.18; fallback.add(hairSide);
    const hairSide2 = hairSide.clone(); hairSide2.position.x = 0.39; hairSide2.rotation.z = 0.18; fallback.add(hairSide2);
    scene.add(fallback);

    let vrm: any = null;
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    loader.load("/models/nyra.vrm", (gltf) => {
      const loaded = gltf.userData.vrm;
      if (!loaded) return;
      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.removeUnnecessaryJoints(gltf.scene);
      scene.remove(fallback);
      vrm = loaded;
      vrm.scene.rotation.y = Math.PI;
      vrm.scene.position.y = -0.95;
      scene.add(vrm.scene);
    }, undefined, () => { /* Keep the built-in fallback if no VRM file is installed. */ });

    let frame = 0;
    const clock = new THREE.Clock();
    let mouth = 0;
    let blink = 0;
    let nextBlink = 2.5;
    const setExpression = (name: string, value: number) => {
      try { vrm?.expressionManager?.setValue(name, value); } catch { /* Model may not define this blendshape. */ }
    };
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const { speaking: isSpeaking, listening: isListening, thinking: isThinking } = stateRef.current;

      // --- Lip-sync: syllable-rate mouth movement while speaking. ---
      const targetMouth = isSpeaking
        ? 0.35 + 0.45 * Math.abs(Math.sin(t * 7.3)) * (0.6 + 0.4 * Math.sin(t * 17.1))
        : isListening ? 0.08 : 0;
      mouth += (targetMouth - mouth) * Math.min(1, dt * 14);

      // --- Blinking: every 2.5–5 seconds, quick close and reopen. ---
      nextBlink -= dt;
      if (nextBlink <= 0) { blink = 1; nextBlink = 2.5 + Math.random() * 2.5; }
      blink = Math.max(0, blink - dt * 9);
      const eyeOpen = blink > 0.5 ? 1 - (blink - 0.5) * 2 : 1 - blink * 2;
      const eyeScaleY = Math.max(0.08, eyeOpen);

      // --- Fallback avatar: jaw, eyes, brows, head. ---
      jaw.position.y = 1.28 - mouth * 0.09;
      jaw.scale.y = 0.35 + mouth * 0.9;
      eyes.forEach(e => { e.scale.y = eyeScaleY; });
      const browLift = isListening ? 0.045 : isThinking ? -0.03 : 0;
      brows.forEach((b, i) => { b.position.y = 1.62 + browLift; b.rotation.z = Math.PI / 2 + (i === 0 ? -1 : 1) * (isThinking ? 0.12 : 0); });
      fallback.position.y = Math.sin(t * 1.15) * 0.035;
      fallback.rotation.y = Math.sin(t * 0.42) * 0.08;
      fallback.rotation.z = isThinking ? 0.06 : 0;
      fallback.rotation.x = isSpeaking ? Math.sin(t * 2.2) * 0.02 : 0;

      // --- VRM model: real blendshapes when a model is loaded. ---
      if (vrm) {
        vrm.update(dt);
        const viseme = Math.sin(t * 9.1) > 0 ? "aa" : Math.sin(t * 13.7) > 0 ? "ih" : "ou";
        setExpression("aa", viseme === "aa" ? mouth : 0);
        setExpression("ih", viseme === "ih" ? mouth * 0.8 : 0);
        setExpression("ou", viseme === "ou" ? mouth * 0.7 : 0);
        setExpression("blink", 1 - eyeScaleY);
        setExpression("happy", isSpeaking ? 0.3 : 0);
        setExpression("surprised", isListening ? 0.45 : 0);
        setExpression("neutral", 1);
        vrm.scene.rotation.y = Math.PI + Math.sin(t * 0.4) * 0.07;
        vrm.scene.rotation.z = isThinking ? 0.05 : 0;
      }
      renderer.render(scene, camera);
    };
    animate();

    const resize = () => {
      if (!element) return;
      camera.aspect = element.clientWidth / element.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(element.clientWidth, element.clientHeight);
    };
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      renderer.dispose();
      if (element.contains(renderer.domElement)) element.removeChild(renderer.domElement);
      scene.traverse(obj => {
        if (obj instanceof THREE.Mesh) { obj.geometry.dispose(); }
      });
    };
  }, []);

  return <div className={`avatar-canvas ${speaking ? "is-speaking" : ""} ${listening ? "is-listening" : ""} ${thinking ? "is-thinking" : ""}`} ref={host}>
    <div className="avatar-aura"/><div className="avatar-placeholder-note">3D AVATAR SPACE</div>
  </div>;
}
