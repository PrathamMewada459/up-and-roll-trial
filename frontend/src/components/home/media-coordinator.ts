"use client";

const VIDEO_PLAY_EVENT = "upnroll:video-play";

/** Notify all other video players on the page to pause immediately. */
export function claimVideoPlayback(id: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<{ id: string }>(VIDEO_PLAY_EVENT, { detail: { id } }));
}

/** Subscribe to playback claims from any other video player on the page. */
export function subscribeOtherVideoPlay(selfId: string, onOtherPlay: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ id?: string }>;
    if (custom.detail?.id && custom.detail.id !== selfId) {
      onOtherPlay();
    }
  };
  window.addEventListener(VIDEO_PLAY_EVENT, handler);
  return () => window.removeEventListener(VIDEO_PLAY_EVENT, handler);
}
