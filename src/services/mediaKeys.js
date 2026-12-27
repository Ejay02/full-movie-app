const mediaKeys = {
  MediaPlayPause:'toggle', MediaPlay:'play', MediaPause:'pause',
  MediaRewind:'rewind', MediaFastForward:'forward',
  85:'toggle', 89:'rewind', 90:'forward', 126:'play', 127:'pause',
  179:'toggle', 412:'rewind', 413:'pause', 415:'play', 417:'forward'
};

export function mediaAction(event) {
  if (event.type === 'remote-media') return event.detail;
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
      event.target?.matches?.('input,textarea,select,[contenteditable=true]')) return;
  const action = mediaKeys[event.key] || (event.key === 'Unidentified' || !event.key ? mediaKeys[event.keyCode] : null);
  if (action) event.preventDefault();
  return event.repeat && action === 'toggle' ? null : action;
}

export function enableSound(video) {
  video.defaultMuted = false;
  video.muted = false;
  if (video.volume === 0) video.volume = 1;
}
