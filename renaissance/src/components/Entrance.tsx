import type { Site } from "@/lib/facts";
import { Flag } from "./Flag";

/** An arc of light around the door. Position comes from staff, never guessed. */
function DoorMarker({ x, y }: { x: number; y: number }) {
  return (
    <svg className="door" viewBox="0 0 100 100" aria-hidden="true" style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>
      <circle cx="50" cy="50" r="44" className="door-edge" />
      <circle cx="50" cy="50" r="44" className="door-light" />
    </svg>
  );
}

export function Entrance({ photo }: { photo: Site["arrival"]["photo"] }) {
  if (photo.value) {
    const { src, alt, width, height, door } = photo.value;
    return (
      <figure className="entrance">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} width={width} height={height} fetchPriority="high" />
        <DoorMarker {...door} />
        <Flag show={photo.unconfirmed} />
      </figure>
    );
  }
  if (!photo.unconfirmed) return null;
  return (
    <figure className="entrance entrance-example">
      <DoorMarker x={0.7} y={0.27} />
      <figcaption>
        <Flag show need="Foto da entrada vista do estacionamento" />
        <span>Exemplo da marcação. Este não é o prédio e a posição não é real.</span>
      </figcaption>
    </figure>
  );
}
