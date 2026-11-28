import { useEffect, useState } from "react";
import type { Station } from "../stations";

interface Props {
  station: Station;
  image?: string;
  size?: "sm" | "md" | "lg";
  spinning?: boolean;
}

/** Album art when we have it, otherwise generated neon artwork for the station. */
export function StationArt({ station, image, size = "md", spinning }: Props) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [image]);
  const [c1, c2] = station.colors;
  const showImage = image && !failed;
  return (
    <div
      className={`art art-${size} ${spinning ? "is-live" : ""}`}
      style={{ "--c1": c1, "--c2": c2 } as React.CSSProperties}
    >
      {showImage ? (
        <img src={image} alt="" draggable={false} onError={() => setFailed(true)} referrerPolicy="no-referrer" />
      ) : (
        <div className="art-generated">
          <div className="art-rings" />
          <span className="art-glyph">{station.glyph}</span>
        </div>
      )}
    </div>
  );
}
