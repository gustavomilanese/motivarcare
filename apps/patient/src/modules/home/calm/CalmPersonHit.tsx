import type { SyntheticEvent } from "react";
import { professionalPhotoSrc } from "../../app/services/api";

/** Foto + nombre + meta en fila (bloque `.con` Ronda 2). */
export function CalmPersonHit(props: {
  name: string;
  meta?: string | null;
  photoUrl: string | null;
  onImageFallback: (event: SyntheticEvent<HTMLImageElement>) => void;
  onOpenProfile: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`calm-person__hit${props.className ? ` ${props.className}` : ""}`}
      onClick={props.onOpenProfile}
    >
      <span className="calm-person-ring">
        <img
          src={professionalPhotoSrc(props.photoUrl)}
          alt=""
          width={52}
          height={52}
          onError={props.onImageFallback}
        />
      </span>
      <span className="calm-person__copy">
        <strong>{props.name}</strong>
        {props.meta ? <span className="calm-person__meta">{props.meta}</span> : null}
      </span>
    </button>
  );
}
