import { useEffect, useRef } from "react";

// All rings share one 3D origin. The pointer turns the model without moving the page.
export default function Atmosphere() {
  const scene = useRef(null);
  useEffect(() => {
    const node = scene.current;
    const motion = matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)");
    function turn(event) {
      if (!motion.matches) return;
      const bounds = node.getBoundingClientRect();
      node.style.setProperty("--turn", ((event.clientX - bounds.left) / bounds.width * 70 - 35) + "deg");
    }
    function reset() { node.style.removeProperty("--turn"); }
    node.addEventListener("pointermove", turn);
    node.addEventListener("pointerleave", reset);
    motion.addEventListener("change", reset);
    return () => {
      node.removeEventListener("pointermove", turn);
      node.removeEventListener("pointerleave", reset);
      motion.removeEventListener("change", reset);
    };
  }, []);
  return <div ref={scene} className="atmosphere" aria-hidden="true">
    <div className="orb-shadow" />
    <div className="orb-model">
      {[0, 30, 60, 90, 120, 150].map(angle =>
        <i key={angle} className="meridian" style={{transform: `rotateY(${angle}deg)`}} />)}
      <i className="equator" /><i className="orbit" /><i className="orbit second" />
    </div>
  </div>;
}
