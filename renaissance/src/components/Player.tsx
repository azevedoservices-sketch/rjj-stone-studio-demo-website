"use client";
import { useState } from "react";

type Labels = { play: string; external: string; notice: string; failed: string; playing: string };

/** Nothing is requested from YouTube, not even a thumbnail, until the visitor presses play. */
export function Player({ videoId, title, poster, focus, morph, labels, children }: { videoId: string; title: string; poster: string; focus?: string; morph?: string; labels: Labels; children?: React.ReactNode }) {
  const [on, setOn] = useState(false);
  return (
    <div className="player" data-on={on || undefined}>
      <div className="player-frame">
        {on ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`}
            title={labels.playing.replace("{title}", title)}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            ref={(el) => el?.focus()}
          />
        ) : (
          <>
            <img src={poster} alt="" style={{ objectPosition: focus, viewTransitionName: morph }} loading="lazy" />
            <div className="player-shade" aria-hidden="true" />
          </>
        )}
      </div>
      <div className="player-text">
        {children}
        <div className="player-actions">
          {on ? <span role="status">{labels.failed}</span> : (
            <button type="button" className="play" onClick={() => setOn(true)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>{labels.play}
            </button>
          )}
          <a className="btn-text" href={`https://www.youtube.com/watch?v=${videoId}`}>{labels.external}</a>
        </div>
        {on ? null : <p className="player-note">{labels.notice}</p>}
      </div>
    </div>
  );
}
