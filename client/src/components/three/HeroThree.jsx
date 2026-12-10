'use client';

import { useRef, useEffect, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float, Environment, Html, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { motion } from 'framer-motion';

const HeroScene = ({ isLoaded, setIsLoaded }) => {
  const groupRef = useRef();
  const dumbbellRef = useRef();
  const plateRefs = useRef([]);
  const { camera, viewport } = useThree();
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (event) => {
      const rect = event.currentTarget.getBoundingClientRect();
      setMousePosition({
        x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
        y: -((event.clientY - rect.top) / rect.height) * 2 + 1,
      });
    };

    const canvas = document.querySelector('canvas');
    if (canvas) {
      canvas.addEventListener('mousemove', handleMouseMove);
      return () => canvas.removeEventListener('mousemove', handleMouseMove);
    }
  }, []);

  useFrame((state, delta) => {
    const time = state.clock.getElapsedTime();

    if (groupRef.current) {
      groupRef.current.rotation.y = mousePosition.x * 0.15 + Math.sin(time * 0.3) * 0.05;
      groupRef.current.rotation.x = mousePosition.y * 0.1 + Math.cos(time * 0.2) * 0.03;
    }

    if (dumbbellRef.current) {
      dumbbellRef.current.rotation.y += delta * 0.3;
      dumbbellRef.current.rotation.x = Math.sin(time * 0.5) * 0.1;
    }

    plateRefs.current.forEach((plate, index) => {
      if (plate) {
        const offset = index * Math.PI * 0.5;
        plate.rotation.z = Math.sin(time * 0.8 + offset) * 0.15;
        plate.position.y = Math.cos(time * 0.6 + offset) * 0.08;
      }
    });
  });

  useEffect(() => {
    const timer = setTimeout(() => setIsLoaded(true), 100);
    return () => clearTimeout(timer);
  }, [setIsLoaded]);

  return (
    <group ref={groupRef}>
      <Environment
        preset="warehouse"
        background={false}
        ground={false}
      >
        <mesh ref={dumbbellRef} position={[0, 0, 0]} scale={1.2}>
          <group>
            <mesh
              geometry={new THREE.CylinderGeometry(0.08, 0.08, 1.8, 16)}
              material={new THREE.MeshStandardMaterial({
                color: 0x1a1a1a,
                metalness: 0.9,
                roughness: 0.1,
              })}
              position={[0, 0, 0]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={new THREE.CylinderGeometry(0.35, 0.35, 0.12, 16)}
              material={new THREE.MeshStandardMaterial({
                color: 0xD0F529,
                metalness: 0.3,
                roughness: 0.4,
                emissive: 0xD0F529,
                emissiveIntensity: 0.3,
              })}
              position={[0, 0.96, 0]}
              castShadow
              receiveShadow
            >
              <Float factor={2} speed={1.5} />
            </mesh>
            <mesh
              geometry={new THREE.CylinderGeometry(0.35, 0.35, 0.12, 16)}
              material={new THREE.MeshStandardMaterial({
                color: 0xD0F529,
                metalness: 0.3,
                roughness: 0.4,
                emissive: 0xD0F529,
                emissiveIntensity: 0.3,
              })}
              position={[0, -0.96, 0]}
              castShadow
              receiveShadow
            >
              <Float factor={2} speed={1.5} phase={Math.PI} />
            </mesh>
            <mesh
              geometry={new THREE.TorusGeometry(0.35, 0.04, 8, 32)}
              material={new THREE.MeshStandardMaterial({
                color: 0x1a1a1a,
                metalness: 0.9,
                roughness: 0.1,
              })}
              position={[0, 0.96, 0]}
              castShadow
            />
            <mesh
              geometry={new THREE.TorusGeometry(0.35, 0.04, 8, 32)}
              material={new THREE.MeshStandardMaterial({
                color: 0x1a1a1a,
                metalness: 0.9,
                roughness: 0.1,
              })}
              position={[0, -0.96, 0]}
              castShadow
            />
            <mesh
              geometry={new THREE.CylinderGeometry(0.06, 0.06, 0.4, 12)}
              material={new THREE.MeshStandardMaterial({
                color: 0x2a2a2a,
                metalness: 0.8,
                roughness: 0.2,
              })}
              position={[0, 0.6, 0]}
              castShadow
            />
            <mesh
              geometry={new THREE.CylinderGeometry(0.06, 0.06, 0.4, 12)}
              material={new THREE.MeshStandardMaterial({
                color: 0x2a2a2a,
                metalness: 0.8,
                roughness: 0.2,
              })}
              position={[0, -0.6, 0]}
              castShadow
            />
          </group>
        </mesh>

        <Float factor={3} speed={1.2}>
          <group>
            {Array.from({ length: 6 }).map((_, i) => (
              <mesh
                key={i}
                ref={(el) => (plateRefs.current[i] = el)}
                position={[
                  Math.cos(i * Math.PI / 3) * 2.2,
                  0.5 + Math.sin(i * 0.7) * 0.3,
                  Math.sin(i * Math.PI / 3) * 2.2
                ]}
                scale={0.6 + i * 0.1}
                castShadow
                receiveShadow
              >
                <group>
                  <mesh
                    geometry={new THREE.CylinderGeometry(0.4, 0.4, 0.1, 16)}
                    material={new THREE.MeshStandardMaterial({
                      color: 0x1a1a1a,
                      metalness: 0.8,
                      roughness: 0.2,
                    })}
                    castShadow
                  />
                  <mesh
                    geometry={new THREE.TorusGeometry(0.4, 0.03, 8, 32)}
                    material={new THREE.MeshStandardMaterial({
                      color: 0xD0F529,
                      metalness: 0.3,
                      roughness: 0.4,
                      emissive: 0xD0F529,
                      emissiveIntensity: 0.2,
                    })}
                    position={[0, 0.05, 0]}
                    castShadow
                  />
                </group>
              </mesh>
            ))}
          </group>
        </Float>

        <Float factor={2} speed={1}>
          {Array.from({ length: 4 }).map((_, i) => (
            <mesh
              key={`kettlebell-${i}`}
              position={[
                Math.cos(i * Math.PI / 2 + Math.PI / 4) * 3,
                -0.5,
                Math.sin(i * Math.PI / 2 + Math.PI / 4) * 3
              ]}
              scale={0.5}
              castShadow
              receiveShadow
            >
              <group>
                <mesh
                  geometry={new THREE.SphereGeometry(0.3, 16, 16)}
                  material={new THREE.MeshStandardMaterial({
                    color: 0x1a1a1a,
                    metalness: 0.8,
                    roughness: 0.2,
                  })}
                  castShadow
                />
                <mesh
                  geometry={new THREE.TorusGeometry(0.15, 0.06, 8, 16, Math.PI * 1.5)}
                  material={new THREE.MeshStandardMaterial({
                    color: 0x1a1a1a,
                    metalness: 0.8,
                    roughness: 0.2,
                  })}
                  rotation={[Math.PI / 2, 0, 0]}
                  position={[0, 0.35, 0]}
                  castShadow
                />
              </group>
            </mesh>
          ))}
        </Float>
      </Environment>

      <ContactShadows
        opacity={0.3}
        scale={8}
        blur={2}
        far={10}
      />
    </group>
  );
};

const HeroCanvas = ({ className }) => {
  const [isLoaded, setIsLoaded] = useState(false);

  return (
    <div className={className} style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Canvas
        camera={{ position: [0, 0, 6], fov: 45 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: false }}
        shadows={true}
        style={{ touchAction: 'none' }}
      >
        <color attach="background" args={['#0B0B0D']} />
        <ambientLight intensity={0.6} />
        <directionalLight
          position={[5, 10, 5]}
          intensity={2}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-far={20}
          shadow-camera-left={-10}
          shadow-camera-right={10}
          shadow-camera-top={10}
          shadow-camera-bottom={-10}
        />
        <directionalLight
          position={[-5, 5, -5]}
          intensity={1}
          color="#D0F529"
        />
        <pointLight
          position={[0, 3, 3]}
          color="#D0F529"
          intensity={1}
          distance={10}
          decay={2}
        />
        <HeroScene isLoaded={isLoaded} setIsLoaded={setIsLoaded} />
      </Canvas>

      {!isLoaded && (
        <div
          className="absolute inset-0 flex items-center justify-center bg-background"
          style={{ zIndex: 1 }}
        >
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-text">Loading 3D scene...</p>
          </div>
        </div>
      )}

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: isLoaded ? 1 : 0 }}
        transition={{ duration: 0.8, delay: 0.3 }}
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse at center, transparent 0%, #0B0B0D 100%)' }}
      />
    </div>
  );
};

export default function HeroThree({ className = 'w-full h-[70vh] md:h-[80vh] lg:h-[90vh]' }) {
  return <HeroCanvas className={className} />;
}