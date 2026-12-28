<template>
  <div class="together-player">
    <div class="playback-status pa-3" role="status" aria-live="polite">
      <strong :class="connected ? 'cyan--text' : 'amber--text'">{{ connected ? 'Watch together' : 'Reconnecting to room…' }}</strong>
      <span class="grey--text text--lighten-1 ml-2">You · {{ statusText }}</span>
      <span class="grey--text text--lighten-1 ml-2">{{ partner }} · {{ partnerStatus }}</span>
    </div>
    <v-alert v-if="error" dense outlined type="warning" class="ma-3">
      <p class="mb-2">{{ error }}</p>
      <div class="d-flex flex-wrap align-center gap-2">
        <v-btn small outlined color="cyan" class="text-none" @click="$emit('choose-source')">Use a direct video</v-btn>
        <v-btn small text class="text-none" @click="loadSource">Retry stream</v-btn>
        <v-btn v-if="providerDenied && providerUrl" small text class="text-none" :href="providerUrl" target="_blank" rel="noopener noreferrer">Watch separately</v-btn>
      </div>
    </v-alert>
    <div v-if="loadingSource || nativeSource || embeddedPlayback" class="video-stage">
      <div v-if="loadingSource" class="source-loading" role="status">Finding your stream…</div>
      <video v-if="nativeSource" ref="video" controls playsinline preload="metadata"
        @pointerdown="markLocalControl" @keydown="markLocalControl"
        @loadedmetadata="onVideoReady" @durationchange="onVideoReady" @canplay="onVideoReady" @play="publish('play')"
        @pause="publish('pause')" @seeked="publish('seeked')" @timeupdate="heartbeat" @ended="publish('ended')"
        @waiting="buffering = true" @stalled="buffering = true" @playing="onPlaying"
        @error="recoverStream">
        <track v-for="track in nativeSource.subtitleTracks || []" :key="track.src" kind="subtitles"
          :src="track.src" :srclang="track.srclang" :label="track.label" :default="!!track.default" />
      </video>
      <iframe ref="embed" v-else-if="embedSrc" :key="embedRevision" :src="embedSrc"
        :title="`${media.title || 'Movie'} provider player`" allow="autoplay; encrypted-media; fullscreen"
        allowfullscreen referrerpolicy="origin"></iframe>
      <div v-else-if="embeddedPlayback" class="source-loading">
        Ready at {{ formatTime(sharedPosition) }}
      </div>
      <v-btn v-if="needsGesture && shared && shared.playing && nativeSource" class="join-playback" color="cyan" dark @click="restorePlayback">Play with sound</v-btn>
    </div>
    <div v-if="nativeSource || !error" class="pa-3 d-flex flex-wrap align-center gap-2">
      <v-btn v-if="nativeSource || embeddedPlayback" small color="cyan" class="black--text text-none" :disabled="!connected || !playbackLoaded" @click="togglePlayback">{{ shared && shared.playing ? 'Pause together' : 'Play together' }}</v-btn>
      <v-btn v-if="nativeSource || embeddedPlayback" small outlined color="cyan" class="text-none" :disabled="!shared || !connected" @click="syncNow">
        Sync to shared position
      </v-btn>
      <v-btn v-if="!directSource" small text color="cyan" @click="nextServer">Next server</v-btn>
      <template v-if="embeddedPlayback">
        <v-btn small text aria-label="Skip back 10 seconds together" :disabled="!connected || !playbackLoaded" @click="seekTogether(-10)">−10s</v-btn>
        <v-btn small text aria-label="Skip forward 10 seconds together" :disabled="!connected || !playbackLoaded" @click="seekTogether(10)">+10s</v-btn>
      </template>
      <span v-if="shared" class="caption grey--text">{{ shared.playing ? 'Room clock' : 'Paused' }} · {{ formatTime(sharedPosition) }}</span>
      <label v-if="qualityLevels.length" class="quality-choice">Quality
        <select v-model.number="quality" aria-label="Video quality" @change="setQuality"><option :value="-1">Auto</option><option v-for="level in qualityLevels" :key="level.index" :value="level.index">{{ level.label }}</option></select>
      </label>
      <v-btn v-if="!error" small text color="cyan" class="text-none" @click="$emit('choose-source')">Use a direct video</v-btn>
      <p v-if="embeddedPlayback" class="caption grey--text mb-0 provider-note">
        Use the room controls above to stay together. Resuming or skipping reloads the provider player.
        If playback waits for a tap, press play inside the video.
      </p>
    </div>
  </div>
</template>

<script>
import { enableSound, mediaAction } from '@/services/mediaKeys';
import firebaseSync from "@/services/firebaseSync";
import { getPersonalMediaSource } from "@/data/personalMediaLibrary";
import { mediaKey, playbackPosition } from "@/services/playbackSync";
import { confirmedPosition, nextEmbed, playerEvent, rememberPlayer, failedEmbed, playbackUrl, preferAlternate, providerRoomUrl, providerWatchUrl } from "@/services/providerPlayback";

export default {
  props: { media: Object, roomId: String, currentUser: String },
  data: () => ({ connected: false, offset: 0, shared: null, error: "", needsGesture: false, providerDenied: false, alternateServer: false,
    triedEmbeds: [], localPlaying: false, lastProgress: 0, embedPosition: null, embedTarget: 0,
    embedSrc: '', embedRevision: 0, appliedEmbedCommand: null, controlSequence: 0,
    buffering: false, recoveryAttempts: 0, recoveryTimer: null, quality: -1, qualityLevels: [],
    resolvedSource: null, loadingSource: false, sourceReady: false, playbackLoaded: false, sourceRequest: null, sourceGeneration: 0, hls: null, closing: false,
    clientId: `${Date.now()}-${Math.random().toString(36).slice(2)}`, applyingUntil: 0, localControlUntil: 0,
    lastSent: 0, stops: [], tick: Date.now(), timer: null }),
  computed: {
    directSource() {
      if (!this.media.useEmbed && this.media.sourceUrl) return { sourceUrl: this.media.sourceUrl, subtitleTracks: [] };
      const source = getPersonalMediaSource(this.media.mediaType, this.media.mediaId);
      return source?.sourceType === "video" ? source : null;
    },
    nativeSource() { return this.directSource || this.resolvedSource; },
    providerUrl() { return providerWatchUrl(this.media.mediaType, this.media.mediaId, this.media.season || 1, this.media.episode || 1); },
    roomProviderUrl() { return providerRoomUrl(this.media.mediaType, this.media.mediaId, this.media.season || 1, this.media.episode || 1); },
    embeddedPlayback() { return this.providerDenied && !!this.roomProviderUrl && !this.nativeSource; },
    key() { return mediaKey(this.media, 'native'); },
    sharedPosition() { return playbackPosition(this.shared, this.tick + this.offset); },
    partner() { return this.currentUser === 'Ejay' ? 'Timi' : 'Ejay'; },
    sessionId() { return String(this.media.timestamp || [this.media.mediaType, this.media.mediaId, this.media.season, this.media.episode].join('-')); },
    partnerStatus() {
      if (!this.connected) return 'Checking…';
      if (!this.$store.getters.isUserOnline(this.partner)) return 'Offline';
      const sessions = Object.values(this.$store.state.presence[this.partner] || {});
      return sessions.filter(s => s.player?.room === this.roomId && s.player.session === this.sessionId)
        .sort((a,b) => b.updatedAt - a.updatedAt)[0]?.player.status || 'Online';
    },
    statusText() {
      if (this.error) return 'Playback needs attention';
      if (this.loadingSource) return 'Loading';
      if (this.needsGesture && this.shared?.playing) return 'Press play';
      if (this.buffering && !this.embeddedPlayback) return 'Buffering';
      if (this.localPlaying && this.tick - this.lastProgress < 15000) return 'Playing';
      if (this.embeddedPlayback && this.shared?.playing) return this.embedPosition === null ? 'Waiting for playback' : 'Playback unconfirmed';
      if (this.localPlaying) return 'Waiting for playback';
      if (!this.embeddedPlayback && !this.sourceReady) return 'Loading';
      return this.shared ? 'Paused' : 'Ready';
    },
  },
  watch: {
    statusText() { this.reportReadiness(); },
  },
  mounted() {
    this.reportReadiness();
    window.addEventListener('message', this.checkEmbed);
    window.addEventListener('keydown', this.mediaControl);
    window.addEventListener('remote-media', this.mediaControl);
    this.loadSource();
    this.stops.push(firebaseSync.subscribeToClock((offset) => { this.offset = offset; }));
    this.stops.push(firebaseSync.subscribeToConnection((connected) => { this.connected = connected; }));
    this.stops.push(firebaseSync.subscribeToPlayback((state) => {
      this.playbackLoaded = true;
      if (!state || state.mediaKey !== this.key || !Number.isFinite(state.position) || !Number.isFinite(state.updatedAt)) return;
      this.shared = state;
      if (state.clientId !== this.clientId) this.restorePlayback();
    }, this.roomId, (error) => { this.error = `Playback sync unavailable: ${error.message}`; }));
    this.timer = setInterval(() => { this.tick = Date.now(); }, 1000);
  },
  beforeDestroy() {
    window.removeEventListener('message', this.checkEmbed);
    window.removeEventListener('keydown', this.mediaControl);
    window.removeEventListener('remote-media', this.mediaControl);
    this.closing = true;
    window.dispatchEvent(new CustomEvent('player-readiness', {detail:null}));
    if (this.sourceRequest) this.sourceRequest.abort();
    clearTimeout(this.recoveryTimer);
    if (this.hls) this.hls.destroy();
    this.stops.forEach((stop) => stop());
    clearInterval(this.timer);
  },
  methods: {
    markLocalControl() { this.localControlUntil = Date.now() + 3000; },
    reportReadiness() {
      if (!this.closing) window.dispatchEvent(new CustomEvent('player-readiness', {
        detail: {room:this.roomId, session:this.sessionId, status:this.statusText}
      }));
    },
    onPlaying() {
      this.localPlaying = true;
      this.lastProgress = Date.now();
      this.buffering = false;
      this.error = '';
    },
    setQuality() { if (this.hls) { this.hls.autoLevelCapping = -1; this.hls.currentLevel = this.quality; } },
    recoverStream() {
      if (this.closing || this.recoveryTimer) return;
      if (this.recoveryAttempts >= 2) {
        if (!this.directSource && this.roomProviderUrl) {
          this.resolvedSource = null;
          this.providerDenied = true;
          this.error = '';
          this.buffering = false;
          this.syncEmbeddedPlayback();
          return;
        }
        this.error = 'The stream stopped. Retry to continue at the shared position.';
        return;
      }
      this.recoveryAttempts++;
      this.buffering = true;
      this.recoveryTimer = setTimeout(() => { this.recoveryTimer = null; this.loadSource(true); }, 1500 * this.recoveryAttempts);
    },
    async loadSource(recovering = false) {
      if (recovering !== true) this.recoveryAttempts = 0;
      clearTimeout(this.recoveryTimer); this.recoveryTimer = null;
      this.qualityLevels = []; this.quality = -1;
      this.localPlaying = false;
      this.needsGesture = false;
      this.sourceReady = false;
      const generation = ++this.sourceGeneration;
      if (this.sourceRequest) this.sourceRequest.abort();
      this.error = '';
      this.triedEmbeds = [];
      this.alternateServer = preferAlternate(this.roomProviderUrl);
      this.providerDenied = false;
      this.embedSrc = '';
      this.appliedEmbedCommand = null;
      if (this.hls) { this.hls.destroy(); this.hls = null; }
      this.resolvedSource = null;
      if (!this.directSource) {
        const controller = new AbortController();
        this.sourceRequest = controller;
        this.loadingSource = true;
        const deadline = setTimeout(() => {
          if (!controller.signal.aborted && generation === this.sourceGeneration) {
            controller.abort();
            this.loadingSource = false;
            this.recoverStream();
          }
        }, 15000);
        try {
          const query = new URLSearchParams({ type: this.media.mediaType, id: this.media.mediaId,
            season: this.media.season || 1, episode: this.media.episode || 1 });
          const response = await fetch(`/api/stream?${query}`, { signal: controller.signal });
          const source = await response.json();
          if (controller.signal.aborted) return;
          if (!response.ok) {
            this.providerDenied = source.code === 'provider_denied';
            if (this.embeddedPlayback) {
              this.syncEmbeddedPlayback();
              return;
            }
            throw new Error(source.message || 'Stream unavailable.');
          }
          if (!controller.signal.aborted) this.resolvedSource = source;
        } catch (error) {
          if (!controller.signal.aborted) {
            this.error = error.message;
            if (!this.providerDenied) this.recoverStream();
          }
        } finally { clearTimeout(deadline); if (!controller.signal.aborted) this.loadingSource = false; }
        if (controller.signal.aborted || this.sourceRequest !== controller || !this.resolvedSource) return;
      }
      await this.$nextTick();
      if (this.closing || generation !== this.sourceGeneration) return;
      await this.attachSource(generation);
    },
    async attachSource(generation) {
      const video = this.$refs.video;
      const source = this.nativeSource;
      if (!video || !source) return;
      enableSound(video);
      if (this.hls) { this.hls.destroy(); this.hls = null; }
      const isHls = source.mimeType?.includes('mpegurl') || /\.m3u8(?:\?|$)/i.test(source.sourceUrl);
      if (!isHls) { video.src = source.sourceUrl; return; }
      const { default: Hls } = await import('hls.js');
      if (this.closing || video !== this.$refs.video || generation !== this.sourceGeneration) return;
      if (!Hls.isSupported()) {
        if (video.canPlayType('application/vnd.apple.mpegurl')) video.src = source.sourceUrl;
        else this.error = 'This browser cannot play this stream. Try Safari, Chrome or Edge.';
        return;
      }
      const player = new Hls({ maxBufferLength: 30 });
      this.hls = player;
      player.on(Hls.Events.MANIFEST_PARSED, () => {
        if (this.hls !== player) return;
        this.qualityLevels = player.levels.map((level, index) => ({ index, label: level.height ? `${level.height}p` : `${Math.round(level.bitrate / 1000)} kbps` }));
      });
      player.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal && this.hls === player) { player.destroy(); this.hls = null; this.recoverStream(); }
      });
      player.loadSource(source.sourceUrl);
      player.attachMedia(video);
    },
    checkEmbed(event) {
      if (!this.embedSrc || event.source !== this.$refs.embed?.contentWindow) return;
      if (!this.alternateServer && failedEmbed(event, this.$refs.embed, window.location.origin)) return this.nextServer(true);
      if (event.origin !== new URL(this.embedSrc).origin) return;
      let message = event.data;
      if (typeof message === 'string') {
        try { message = JSON.parse(message); } catch (_) { return; }
      }
      const data = playerEvent(message);
      if (!data || !confirmedPosition(data.currentTime, data.duration, this.embedPosition === null ? this.embedTarget : 0)) return;
      if (data.event === 'pause' || data.event === 'ended') this.localPlaying = false;
      if (data.event === 'timeupdate' && data.currentTime > (this.embedPosition ?? this.embedTarget)) {
        this.onPlaying();
        rememberPlayer(this.roomProviderUrl, this.alternateServer);
      }
      this.embedPosition = data.currentTime;
    },
    nextServer(failed = false) {
      if (this.directSource || !this.roomProviderUrl) return;
      const preferred = preferAlternate(this.roomProviderUrl);
      const next = nextEmbed(this.embeddedPlayback ? this.alternateServer : null, preferred, this.triedEmbeds);
      if (next === undefined) {
        if (failed !== true) return this.loadSource();
        this.embedSrc = '';
        this.error = 'No more servers available. Retry to check again.';
        return;
      }
      this.alternateServer = next;
      this.needsGesture = false;
      this.sourceGeneration++;
      this.sourceRequest?.abort();
      clearTimeout(this.recoveryTimer);
      this.recoveryTimer = null;
      this.hls?.destroy();
      this.hls = null;
      this.loadingSource = false;
      this.resolvedSource = null;
      this.qualityLevels = [];
      this.providerDenied = true;
      this.error = '';
      this.syncEmbeddedPlayback(true);
    },
    mediaControl(event) {
      const action = mediaAction(event);
      if (action === 'nextServer') return this.nextServer();
      if (!action || !this.connected || !this.playbackLoaded) return;
      if (action === 'rewind' || action === 'forward') return this.seekTogether(action === 'rewind' ? -10 : 10);
      if (action === 'toggle' || (action === 'play') !== !!this.shared?.playing) return this.togglePlayback();
    },
    async togglePlayback() {
      if (this.embeddedPlayback) {
        await this.send(this.currentSharedPosition(), !this.shared?.playing);
        return;
      }
      const video = this.$refs.video;
      if (!video || !video.readyState || !this.playbackLoaded || !this.sourceReady) { this.error = 'The video is still loading. Try play again in a moment.'; return; }
      const playing = !this.shared?.playing;
      await this.send(video.currentTime, playing);
      await this.restorePlayback();
    },
    formatTime(time) {
      const seconds = Math.max(0, Math.floor(time));
      return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    },
    onVideoReady() {
      const video = this.$refs.video;
      if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
      this.sourceReady = true;
      this.restorePlayback();
    },
    async restorePlayback() {
      if (this.embeddedPlayback) {
        this.syncEmbeddedPlayback();
        return;
      }
      const video = this.$refs.video;
      if (!video || !video.readyState || !this.shared) return;
      this.applyingUntil = Date.now() + 1500;
      const position = playbackPosition(this.shared, Date.now() + this.offset, video.duration);
      if (Math.abs(video.currentTime - position) > 1) video.currentTime = position;
      if (this.shared.playing) {
        const command = this.shared;
        try { await video.play(); if (this.shared === command) this.needsGesture = false; }
        catch (_) { if (this.shared === command && command.playing) this.needsGesture = true; }
      } else { video.pause(); this.needsGesture = false; }
    },
    currentSharedPosition() {
      return playbackPosition(this.shared, Date.now() + this.offset);
    },
    async seekTogether(seconds) {
      await this.send(Math.max(0, this.currentSharedPosition() + seconds), !!this.shared?.playing);
      if (!this.embeddedPlayback) await this.restorePlayback();
    },
    syncEmbeddedPlayback(force = false) {
      if (!this.shared?.playing) {
        this.localPlaying = false;
        this.embedSrc = '';
        this.appliedEmbedCommand = null;
        return;
      }
      // Provider frames cannot be controlled directly. Start or reopen at the
      // room position on commands, but never reload on periodic progress updates.
      const command = this.shared.controlId || this.shared.watchRequestId || '';
      if (!force && this.embedSrc && this.appliedEmbedCommand === command) return;
      this.localPlaying = false;
      this.embedPosition = null;
      if (!this.triedEmbeds.includes(this.alternateServer)) this.triedEmbeds.push(this.alternateServer);
      const url = playbackUrl(this.roomProviderUrl, this.alternateServer, window.location?.origin);
      url.searchParams.set('autoplay', this.alternateServer ? '1' : 'true');
      this.embedTarget = Math.floor(this.currentSharedPosition());
      url.searchParams.set('startAt', this.embedTarget);
      this.appliedEmbedCommand = command;
      this.embedSrc = url.href;
      this.embedRevision++;
    },
    async send(position, playing, control = true) {
      if (!this.connected) { this.error = "Room offline. Reconnect before sharing playback controls."; return; }
      const state = { mediaKey: this.key, position, playing, sender: this.currentUser,
        clientId: this.clientId, updatedAt: Date.now() + this.offset,
        controlId: control ? `${this.clientId}:${++this.controlSequence}` : (this.shared?.controlId || ''),
        watchRequestId: playing && !this.shared?.playing ? `${this.clientId}:${Date.now()}` : (this.shared?.watchRequestId || '') };
      this.shared = state;
      if (this.embeddedPlayback) this.syncEmbeddedPlayback();
      this.lastSent = Date.now();
      try { await firebaseSync.setPlayback(state, this.roomId); this.error = ""; }
      catch (error) { this.error = `Could not share playback: ${error.message}`; }
    },
    publish(event) {
      if (event === 'pause' || event === 'ended') this.localPlaying = false;
      const video = this.$refs.video;
      if (!video || !video.readyState || this.closing || this.loadingSource || !this.sourceReady || !this.playbackLoaded) return;
      // Ignore the echo of a remote command, but keep an immediate user override.
      const playing = !video.paused && !video.ended;
      // Loading, autoplay rejection and browser suspension are not room commands.
      if (this.shared && playing !== this.shared.playing && !video.ended && Date.now() > this.localControlUntil) return;
      if (Date.now() < this.applyingUntil && this.shared && playing === this.shared.playing &&
          Math.abs(video.currentTime - playbackPosition(this.shared, Date.now() + this.offset, video.duration)) < 1.5) return;
      this.send(video.currentTime, playing, event !== 'timeupdate');
    },
    heartbeat() {
      if (this.localPlaying && !this.$refs.video?.paused) this.lastProgress = Date.now();
      if (this.shared?.clientId === this.clientId && Date.now() - this.lastSent > 5000) this.publish('timeupdate');
    },
    syncNow() {
      if (!this.shared) { this.error = "No shared playback position yet. Start the video first."; return; }
      if (this.embeddedPlayback) this.syncEmbeddedPlayback(true);
      else this.restorePlayback();
    },
  },
};
</script>

<style scoped>
.together-player { background: #05070d; }
.video-stage { position: relative; aspect-ratio: 16 / 9; background: #000; }
.source-loading { position: absolute; inset: 0; display: grid; place-items: center; color: #b3d5df; }
video, iframe { width: 100%; height: 100%; display: block; border: 0; }
.join-playback { position: absolute; top: 45%; left: 50%; transform: translateX(-50%); }
.gap-2 { gap: 8px; }
.provider-note { flex-basis: 100%; }
.quality-choice { color: #bdcbd5; font-size: 12px; margin-left: auto; }
.quality-choice select { background: #172231; color: #fff; padding: 8px; margin-left: 6px; border-radius: 6px; }
</style>
