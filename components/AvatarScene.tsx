"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";

export default function AvatarScene({ speaking, listening }: { speaking: boolean; listening: boolean }) {
  const host = useRef<HTMLDivElement>(null);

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
    [-0.17, 0.17].forEach(x => { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 16), eyeMat); eye.position.set(x, 1.48, 0.43); fallback.add(eye); });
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
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      fallback.position.y = Math.sin(t * 1.15) * 0.035;
      fallback.rotation.y = Math.sin(t * 0.42) * 0.08;
      if (vrm) {
        vrm.update(clock.getDelta());
        vrm.scene.rotation.y = Math.PI + Math.sin(t * 0.4) * 0.07;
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

  return <div className={`avatar-canvas ${speaking ? "is-speaking" : ""} ${listening ? "is-listening" : ""}`} ref={host}>
    <div className="avatar-aura"/><div className="avatar-placeholder-note">3D AVATAR SPACE</div>
  </div>;
}
