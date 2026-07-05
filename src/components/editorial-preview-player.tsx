"use client";

import Link from "next/link";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState
} from "react";
import {
  getPlaylistMomentHref,
  getPlaylistMomentPreview,
  getPlaylistMomentTitle,
  getPlaylistTrackId,
  type PlaylistTrack
} from "@/content/playlist";

type EditorialPreviewPlayerContextValue = {
  currentTrack: PlaylistTrack | null;
  isPlaying: boolean;
  isCurrentTrack: (track: PlaylistTrack) => boolean;
  toggleTrack: (track: PlaylistTrack) => void;
  closePreview: () => void;
};

type EditorialPreviewPlayerProviderProps = {
  children: ReactNode;
};

const EditorialPreviewPlayerContext =
  createContext<EditorialPreviewPlayerContextValue | null>(null);

function EditorialPreviewDock({
  currentTrack,
  isPlaying,
  onClose,
  onToggle
}: {
  currentTrack: PlaylistTrack;
  isPlaying: boolean;
  onClose: () => void;
  onToggle: () => void;
}) {
  const preview = getPlaylistMomentPreview(currentTrack.moment);
  const momentTitle = getPlaylistMomentTitle(currentTrack.moment);

  return (
    <div aria-label="Current room preview" className="editorial-player-dock">
      <div className="editorial-player-shell">
        <div className="editorial-player-copy">
          <p className="editorial-player-kicker">Now previewing</p>
          <strong>{currentTrack.title}</strong>
          <p className="editorial-player-meta">
            {currentTrack.artist}
            <span aria-hidden="true"> / </span>
            {momentTitle}
            <span aria-hidden="true"> / </span>
            {currentTrack.bpm}
          </p>
        </div>

        <div className="editorial-player-note">
          <span className="editorial-player-label">{preview.title}</span>
          <p>{currentTrack.note}</p>
        </div>

        <div className="editorial-player-actions">
          <button
            className={`editorial-player-control${isPlaying ? " editorial-player-control-active" : ""}`}
            onClick={onToggle}
            type="button"
          >
            {isPlaying ? "Pause room preview" : "Resume room preview"}
          </button>

          <Link className="editorial-player-link" href={`/posts/${currentTrack.linkedPostSlug}`}>
            Read matching post
          </Link>

          <Link
            className="editorial-player-link"
            href={getPlaylistMomentHref(currentTrack.moment)}
          >
            Open mix
          </Link>

          <button className="editorial-player-dismiss" onClick={onClose} type="button">
            Close deck
          </button>
        </div>
      </div>
    </div>
  );
}

export function EditorialPreviewPlayerProvider({
  children
}: EditorialPreviewPlayerProviderProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const queuedTrackRef = useRef<PlaylistTrack | null>(null);
  const [currentTrack, setCurrentTrack] = useState<PlaylistTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const currentTrackId = currentTrack ? getPlaylistTrackId(currentTrack) : null;

  useEffect(() => {
    const audio = audioRef.current;

    if (!audio) {
      return;
    }

    const player = audio;

    function handlePlay() {
      setIsPlaying(true);
    }

    function handlePause() {
      setIsPlaying(false);
    }

    function handleEnded() {
      player.currentTime = 0;
      setIsPlaying(false);
    }

    player.addEventListener("play", handlePlay);
    player.addEventListener("pause", handlePause);
    player.addEventListener("ended", handleEnded);

    return () => {
      player.removeEventListener("play", handlePlay);
      player.removeEventListener("pause", handlePause);
      player.removeEventListener("ended", handleEnded);
    };
  }, []);

  useEffect(() => {
    if (!currentTrack || !queuedTrackRef.current) {
      return;
    }

    const audio = audioRef.current;

    if (!audio) {
      return;
    }

    const queuedTrack = queuedTrackRef.current;
    const preview = getPlaylistMomentPreview(queuedTrack.moment);
    queuedTrackRef.current = null;

    audio.pause();
    audio.src = preview.src;
    audio.currentTime = 0;
    audio.load();

    void audio.play().catch(() => {
      setIsPlaying(false);
    });
  }, [currentTrack]);

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    const { body } = document;

    if (currentTrack) {
      body.dataset.editorialPreviewOpen = "true";
    } else {
      delete body.dataset.editorialPreviewOpen;
    }

    return () => {
      delete body.dataset.editorialPreviewOpen;
    };
  }, [currentTrack]);

  function closePreview() {
    const audio = audioRef.current;

    queuedTrackRef.current = null;

    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      audio.removeAttribute("src");
      audio.load();
    }

    setIsPlaying(false);
    setCurrentTrack(null);
  }

  function toggleTrack(track: PlaylistTrack) {
    const audio = audioRef.current;
    const nextTrackId = getPlaylistTrackId(track);

    if (currentTrackId === nextTrackId) {
      if (!audio) {
        return;
      }

      if (audio.paused) {
        void audio.play().catch(() => {
          setIsPlaying(false);
        });
        return;
      }

      audio.pause();
      return;
    }

    const preview = getPlaylistMomentPreview(track.moment);
    setCurrentTrack(track);

    if (!audio) {
      queuedTrackRef.current = track;
      return;
    }

    queuedTrackRef.current = null;
    audio.pause();
    audio.src = preview.src;
    audio.currentTime = 0;
    audio.load();

    void audio.play().catch(() => {
      setIsPlaying(false);
    });
  }

  return (
    <EditorialPreviewPlayerContext.Provider
      value={{
        currentTrack,
        isPlaying,
        isCurrentTrack: (track) => getPlaylistTrackId(track) === currentTrackId,
        toggleTrack,
        closePreview
      }}
    >
      {children}

      <audio preload="none" ref={audioRef} />

      {currentTrack ? (
        <EditorialPreviewDock
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          onClose={closePreview}
          onToggle={() => toggleTrack(currentTrack)}
        />
      ) : null}
    </EditorialPreviewPlayerContext.Provider>
  );
}

export function useEditorialPreviewPlayer() {
  const context = useContext(EditorialPreviewPlayerContext);

  if (!context) {
    throw new Error(
      "useEditorialPreviewPlayer must be used within EditorialPreviewPlayerProvider."
    );
  }

  return context;
}
