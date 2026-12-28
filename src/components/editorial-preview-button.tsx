"use client";

import {
  getPlaylistMomentPreview,
  type PlaylistTrack
} from "@/content/playlist";
import { useEditorialPreviewPlayer } from "@/components/editorial-preview-player";

type EditorialPreviewButtonProps = {
  track: PlaylistTrack;
  compact?: boolean;
};

export function EditorialPreviewButton({
  track,
  compact = false
}: EditorialPreviewButtonProps) {
  const {
    isCurrentTrack,
    isPlaying,
    toggleTrack
  } = useEditorialPreviewPlayer();
  const preview = getPlaylistMomentPreview(track.moment);
  const isActiveTrack = isCurrentTrack(track);

  return (
    <div className={`editorial-preview${compact ? " editorial-preview-compact" : ""}`}>
      <button
        className={`editorial-preview-button${isActiveTrack && isPlaying ? " editorial-preview-button-active" : ""}`}
        onClick={() => {
          toggleTrack(track);
        }}
        type="button"
      >
        {isActiveTrack
          ? isPlaying
            ? "Pause room preview"
            : "Resume room preview"
          : "Play room preview"}
      </button>

      <div className="editorial-preview-copy">
        <span className="editorial-preview-label">{preview.title}</span>
        <p className="editorial-preview-note">
          {compact
            ? "Original in-repo audio sketch for this turn."
            : `${preview.description} This is an original site sketch, not the actual song.`}
        </p>
      </div>
    </div>
  );
}
