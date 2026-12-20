import { Component, type ReactNode, useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";

export type SceneMode =
  | "live"
  | "static-user"
  | "static-reduced-motion"
  | "static-no-webgl2"
  | "static-context-lost";

interface ErrorBoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode; onError: () => void },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface SculptureMeshProps {
  pointerTarget: { x: number; y: number };
  paused: boolean;
}

function SculptureMesh({ pointerTarget, paused }: SculptureMeshProps) {
  const groupRef = useRef<Group>(null);

  useFrame((state, delta) => {
    if (!groupRef.current || paused) return;
    const clampedDelta = Math.min(delta, 0.05);
    groupRef.current.rotation.y += clampedDelta * 0.28;
    const targetX = pointerTarget.y * 0.35 + Math.sin(state.clock.elapsedTime * 0.45) * 0.08;
    const targetZ = pointerTarget.x * 0.2;
    groupRef.current.rotation.x += (targetX - groupRef.current.rotation.x) * 0.06;
    groupRef.current.rotation.z += (targetZ - groupRef.current.rotation.z) * 0.06;
  });

  return (
    <group ref={groupRef}>
      <mesh castShadow receiveShadow>
        <torusKnotGeometry args={[0.92, 0.28, 128, 28]} />
        <meshPhysicalMaterial
          color="#d7dee8"
          roughness={0.14}
          metalness={0.08}
          transmission={0.72}
          thickness={1.4}
          ior={1.48}
          clearcoat={0.85}
          clearcoatRoughness={0.1}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2.2, 0.3, 0]}>
        <torusGeometry args={[1.68, 0.025, 24, 96]} />
        <meshStandardMaterial color="#e5d2b5" metalness={0.9} roughness={0.22} />
      </mesh>
      <mesh rotation={[0.45, Math.PI / 3, 0]}>
        <torusGeometry args={[1.95, 0.014, 16, 96]} />
        <meshStandardMaterial color="#7da2c8" metalness={0.75} roughness={0.32} />
      </mesh>
    </group>
  );
}

/** Three.js r163+ (including 0.175 installed here) requires WebGL 2. */
function canCreateWebGL2(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false });
    if (!gl) return false;
    const lose = gl.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}

interface GlassSculptureSceneProps {
  userStatic: boolean;
  prefersReduced: boolean;
  posterSrc: string;
  posterAlt: string;
  onModeChange?: (mode: SceneMode) => void;
}

export function GlassSculptureScene({
  userStatic,
  prefersReduced,
  posterSrc,
  posterAlt,
  onModeChange,
}: GlassSculptureSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [inView, setInView] = useState(true);
  const [webgl2Supported] = useState(() => canCreateWebGL2());
  const [contextLost, setContextLost] = useState(false);
  const [webglReady, setWebglReady] = useState(false);

  const mode: SceneMode = prefersReduced
    ? "static-reduced-motion"
    : userStatic
      ? "static-user"
      : !webgl2Supported
        ? "static-no-webgl2"
        : contextLost
          ? "static-context-lost"
          : "live";

  useEffect(() => {
    onModeChange?.(mode);
  }, [mode, onModeChange]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const showCanvas = mode === "live";

  const poster = (
    <img
      src={posterSrc}
      alt={posterAlt}
      className={`stage-poster ${showCanvas && webglReady ? "is-dimmed" : ""}`}
      width={1344}
      height={756}
    />
  );

  return (
    <div
      ref={containerRef}
      className="stage-frame"
      data-scene-mode={mode}
      data-scene-in-view={String(inView)}
      onPointerMove={(e) => {
        if (!showCanvas) return;
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        pointerRef.current.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      }}
      onPointerLeave={() => {
        pointerRef.current.x = 0;
        pointerRef.current.y = 0;
      }}
    >
      {poster}
      {showCanvas && (
        <div className="stage-canvas">
          <SceneErrorBoundary
            fallback={poster}
            onError={() => {
              setWebglReady(false);
              setContextLost(true);
            }}
          >
            <Canvas
              frameloop={inView ? "always" : "never"}
              dpr={[1, 1.5]}
              camera={{ position: [0, 0, 5.2], fov: 38 }}
              gl={{ antialias: true, alpha: true, powerPreference: "default" }}
              onCreated={({ gl }) => {
                setWebglReady(true);
                const canvas = gl.domElement;
                canvas.addEventListener("webglcontextlost", (event) => {
                  event.preventDefault();
                  setWebglReady(false);
                  setContextLost(true);
                });
                canvas.addEventListener("webglcontextrestored", () => {
                  setContextLost(false);
                  setWebglReady(true);
                });
              }}
            >
              <ambientLight intensity={0.45} color="#dce5f2" />
              <directionalLight position={[4, 5, 5]} intensity={1.9} color="#f5e6cf" />
              <pointLight position={[-4, -2, 3]} intensity={1.3} color="#7ea8d8" />
              <SculptureMesh pointerTarget={pointerRef.current} paused={!inView} />
            </Canvas>
          </SceneErrorBoundary>
        </div>
      )}
    </div>
  );
}
