<template>
  <div class="watch-theater-view">
    <!-- Loader -->
    <div v-if="loading" class="d-flex justify-center align-center full-screen-loader">
      <v-progress-circular :size="70" :width="7" color="error" indeterminate></v-progress-circular>
    </div>

    <!-- Error state -->
    <div v-else-if="errorMessage" class="d-flex flex-column justify-center align-center full-screen-error">
      <v-alert outlined type="error" class="mb-4" max-width="400">
        {{ errorMessage }}
      </v-alert>
      <v-btn color="error" @click="goBack" large>Go Back</v-btn>
    </div>

    <!-- Player Screen -->
    <div
      v-else
      class="theater-player-container"
      @mousemove="resetControlsTimer"
      @touchstart="resetControlsTimer"
    >
      <!-- Floating Top Control Bar -->
      <div
        :class="[
          'theater-control-bar pa-4 d-flex align-center justify-space-between flex-wrap gap-2',
          { 'controls-hidden': controlsHidden && !showEpisodeDrawer }
        ]"
      >
        <div class="d-flex align-center min-w-0">
          <v-btn icon dark large class="back-btn mr-3" aria-label="Back to title" @click="goBack">
            <v-icon>mdi-arrow-left</v-icon>
          </v-btn>
          <div class="min-w-0">
            <div class="white--text text-h6 font-weight-bold text-truncate media-title">
              {{ media.title || media.name }}
            </div>
            <div v-if="mediaType === 'tv'" class="grey--text text-caption text-truncate episode-subtitle">
              S{{ selectedSeason }}:E{{ selectedEpisode }} - {{ currentEpisodeName }}
            </div>
          </div>
        </div>

        <div class="d-flex align-center flex-wrap gap-2">
          <v-btn v-if="activeProviderId === 'native'" small text color="cyan" @click="nextServer">Next server</v-btn>
          <v-btn small text color="cyan" @click="preparePlayback">Reload video</v-btn>
          <label v-if="qualityLevels.length" class="solo-quality">Quality <select v-model.number="quality" aria-label="Video quality" @change="setQuality"><option :value="-1">Auto</option><option v-for="level in qualityLevels" :key="level.index" :value="level.index">{{ level.label }}</option></select></label>

          <!-- Quick Episode Drawer toggle (TV Series only) -->
          <v-btn
            v-if="mediaType === 'tv'"
            color="rgba(255, 255, 255, 0.12)"
            depressed
            small
            class="text-none font-weight-bold mr-2 episode-drawer-btn"
            @click="toggleEpisodeDrawer"
          >
            <v-icon left small>mdi-playlist-play</v-icon>
            Episodes
          </v-btn>

          <!-- Next Ep button -->
          <v-btn
            v-if="hasNextEpisode"
            color="error"
            depressed
            small
            class="text-none font-weight-bold mr-2"
            @click="playNextEpisode"
          >
            <v-icon left small>mdi-skip-next</v-icon>
            Next Ep
          </v-btn>
        </div>
      </div>

      <!-- Server switch notification pill -->
      <transition name="fade">
        <div v-if="showSwitchToast" class="theater-switch-toast pa-3 px-4 d-flex align-center">
          <v-icon small color="#00E5FF" class="mr-2">mdi-server-network</v-icon>
          <span class="white--text caption font-weight-medium">{{ switchToastMessage }}</span>
        </div>
      </transition>

      <!-- Playback screen -->
      <div class="theater-playback-area">
        <div v-if="sourceLoading" class="stream-status" role="status">
          <v-progress-circular indeterminate color="cyan" class="mb-3" />
          <span>Getting your stream ready…</span>
        </div>
        <div v-else-if="streamError" class="stream-status" role="alert">
          <p>{{ streamError }}</p>
          <v-btn color="cyan" class="black--text text-none" @click="preparePlayback">Retry stream</v-btn>
        </div>
        <!-- Native video player -->
        <div v-if="showNativePlayer" class="native-theater-wrapper">
          <video
            ref="player"
            controls
            playsinline
            preload="metadata"
            class="theater-video-player"
            :poster="backdropPath"
            @loadedmetadata="handleLoadedMetadata"
            @durationchange="handleLoadedMetadata"
            @canplay="handleLoadedMetadata"
            @seeked="saveCurrentProgress"
            @play="handlePlay"
            @pause="saveCurrentProgress"
            @timeupdate="handleTimeUpdate"
            @ended="handlePlaybackEnded"
            @playing="clearBufferingCheck"
            @waiting="handleVideoWaiting"
            @error="handleNativeError"
          >
            <track
              v-for="track in (activeSource && activeSource.subtitleTracks) || []"
              :key="`${track.label}-${track.srclang}`"
              kind="subtitles"
              :src="track.src"
              :srclang="track.srclang"
              :label="track.label"
              :default="!!track.default"
            />
          </video>
          <v-btn v-if="needsGesture" class="sound-start" color="cyan" @click="playNative">
            <v-icon left>mdi-volume-high</v-icon>Play with sound
          </v-btn>

          <!-- Native Seek Overlays (FF 10 & Backward 10) -->
          <div class="theater-seek-overlay">
            <v-btn fab dark color="rgba(0, 0, 0, 0.55)" class="seek-btn mx-3" @click="triggerQuickSeek(-10)" title="Rewind 10s">
              <v-icon>mdi-rewind-10</v-icon>
            </v-btn>
            <v-btn fab dark color="rgba(0, 0, 0, 0.55)" class="seek-btn mx-3" @click="triggerQuickSeek(10)" title="Forward 10s">
              <v-icon>mdi-fast-forward-10</v-icon>
            </v-btn>
          </div>

          <!-- Quick Seek Visual Feedback Indicators -->
          <transition name="scale">
            <div v-if="showRewindIndicator" class="quick-seek-feedback rewind-feedback">
              <v-icon large color="white">mdi-rewind-10</v-icon>
              <span class="caption white--text font-weight-bold">-10s</span>
            </div>
          </transition>
          <transition name="scale">
            <div v-if="showForwardIndicator" class="quick-seek-feedback forward-feedback">
              <v-icon large color="white">mdi-fast-forward-10</v-icon>
              <span class="caption white--text font-weight-bold">+10s</span>
            </div>
          </transition>

          <!-- Netflix-Style Autoplay Countdown Card overlay -->
          <v-fade-transition>
            <div v-if="showNextEpisodeCountdown" class="netflix-autoplay-overlay pa-4">
              <div class="d-flex align-center justify-space-between mb-2">
                <span class="white--text font-weight-bold body-2">Next Episode in {{ countdownSeconds }}s</span>
                <v-btn icon x-small dark @click="cancelAutoplay" title="Cancel autoplay">
                  <v-icon x-small>mdi-close</v-icon>
                </v-btn>
              </div>
              <div class="next-ep-details d-flex align-center mb-3">
                <v-img :src="nextEpisodeStill" width="100" height="56" class="rounded mr-3" cover></v-img>
                <div class="min-w-0 flex-grow-1">
                  <div class="white--text text-caption font-weight-bold text-truncate">
                    S{{ selectedSeason }}:E{{ selectedEpisode + 1 }}
                  </div>
                  <div class="grey--text text-caption text-truncate">
                    {{ nextEpisodeName }}
                  </div>
                </div>
              </div>
              <v-btn color="error" block small class="text-none font-weight-bold" @click="triggerNextEpisodeNow">
                Play Now
              </v-btn>
            </div>
          </v-fade-transition>
        </div>

        <!-- Iframe streaming player -->
        <div v-else class="iframe-theater-wrapper">
          <iframe
            v-if="fallbackIframeUrl"
            ref="fallbackPlayer" :key="fallbackIframeUrl"
            title="Cinema Player"
            allowfullscreen
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            referrerpolicy="origin"
            :src="fallbackIframeUrl"
            class="theater-iframe"
          ></iframe>
          <iframe
            v-else-if="activeIframeUrl"
            title="My Library player"
            allowfullscreen
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            sandbox="allow-scripts allow-same-origin allow-presentation"
            referrerpolicy="origin"
            :src="activeIframeUrl"
            class="theater-iframe"
            @load="handleIframeLoaded"
          ></iframe>
        </div>
      </div>

      <!-- In-Player Quick Episode Drawer (TV series) -->
      <transition name="drawer-slide">
        <div v-if="showEpisodeDrawer && mediaType === 'tv'" class="theater-episode-drawer">
          <div class="drawer-header pa-4 d-flex align-center justify-space-between">
            <div class="d-flex align-center">
              <v-icon color="#00E5FF" class="mr-2">mdi-playlist-play</v-icon>
              <span class="white--text font-weight-bold text-subtitle-1">Episodes</span>
            </div>
            <v-btn icon small dark @click="showEpisodeDrawer = false" title="Close drawer">
              <v-icon small>mdi-close</v-icon>
            </v-btn>
          </div>

          <!-- Season Selector -->
          <div class="px-4 pb-3">
            <v-select
              v-model="selectedSeason"
              :items="seasonOptions"
              label="Season"
              dense
              outlined
              dark
              hide-details
              class="theater-season-select"
              @change="handleSeasonChange"
            ></v-select>
          </div>

          <!-- Episodes list -->
          <div class="drawer-episode-list pa-4 pt-0">
            <div v-if="loadingSeasonEpisodes" class="d-flex justify-center py-8">
              <v-progress-circular indeterminate color="#00E5FF" size="32"></v-progress-circular>
            </div>
            <div v-else-if="!episodes.length" class="text-center py-8 grey--text text-caption">
              No episodes found for Season {{ selectedSeason }}.
            </div>
            <div v-else class="episode-list-items">
              <div
                v-for="ep in episodes"
                :key="ep.id"
                :class="[
                  'drawer-episode-item mb-2 pa-2 d-flex align-center',
                  { 'active-episode-item': ep.episode_number === selectedEpisode }
                ]"
                @click="selectDrawerEpisode(ep.episode_number)"
              >
                <div class="drawer-ep-thumb-wrapper mr-3">
                  <v-img
                    :src="episodeStillUrl(ep.still_path)"
                    width="80"
                    height="48"
                    class="rounded"
                    cover
                  >
                    <div
                      v-if="ep.episode_number === selectedEpisode"
                      class="drawer-thumb-playing d-flex align-center justify-center"
                    >
                      <v-icon small color="#00E5FF">mdi-play</v-icon>
                    </div>
                  </v-img>
                </div>
                <div class="min-w-0 flex-grow-1">
                  <div class="d-flex align-center justify-space-between gap-1 mb-1">
                    <span class="white--text text-caption font-weight-bold text-truncate">
                      E{{ ep.episode_number }}. {{ ep.name }}
                    </span>
                    <span v-if="ep.episode_number === selectedEpisode" class="drawer-playing-chip">
                      Playing
                    </span>
                  </div>
                  <div class="grey--text text-caption text-truncate">
                    {{ ep.air_date || (ep.overview ? ep.overview : '') }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </transition>

      <!-- Episode Drawer Backdrop -->
      <transition name="fade">
        <div
          v-if="showEpisodeDrawer && mediaType === 'tv'"
          class="theater-drawer-backdrop"
          @click="showEpisodeDrawer = false"
        ></div>
      </transition>
    </div>
  </div>
</template>

<script>
import { enableSound, mediaAction } from '@/services/mediaKeys';
import { getPersonalMediaSource } from "@/data/personalMediaLibrary";
import { confirmedPosition, nextEmbed, rememberPlayer, failedEmbed, playbackUrl, playerEvent, preferAlternate, providerRoomUrl } from "@/services/providerPlayback";
import { upcomingDigitalRelease } from "@/services/digitalRelease";

function createInitialMedia() {
  return {
    genres: [],
  };
}

export default {
  name: "WatchView",
  data() {
    return {
      media: createInitialMedia(),
      loading: true,
      errorMessage: "",
      hasRestoredPosition: false,
      needsGesture: false,
      lastTrackedSecond: -15,
      bufferingTimeout: null,

      // TV / episode state
      selectedSeason: 1,
      selectedEpisode: 1,
      episodes: [],
      
      // Autoplay Countdown
      showNextEpisodeCountdown: false,
      countdownSeconds: 15,
      playbackFinished: false,
      autoplayCancelled: false,

      // Streaming details
      activeProviderId: "native",
      resolvedSource: null,
      sourceLoading: false,
      streamError: "",
      fallbackIframeUrl: "",
      alternateServer: false, triedEmbeds: [], resumeTarget: 0,
      fallbackStartAt: 0,
      fallbackProgress: null,
      sourceRequest: null,
      hlsPlayer: null,
      quality: -1,
      qualityLevels: [],
      recoveryAttempts: 0,
      recoveryTimer: null,
      providers: [{ name: "Cinema Player", id: "native", movieUrl: () => "", tvUrl: () => "" }],

      // Source Switch Toast Notification
      showSwitchToast: false,
      switchToastMessage: "",
      switchToastTimer: null,

      // Episode drawer
      showEpisodeDrawer: false,
      loadingSeasonEpisodes: false,

      // Controls Auto-Hide
      controlsHidden: false,
      controlsTimer: null,

      // Seek feedback
      showRewindIndicator: false,
      showForwardIndicator: false,
      seekIndicatorTimer: null
    };
  },
  computed: {
    mediaType() {
      return this.$route.params.mediaType || "movie";
    },
    mediaId() {
      return this.$route.params.id;
    },
    backdropPath() {
      if (!this.media.backdrop_path) return "";
      return "https://image.tmdb.org/t/p/w1280/" + this.media.backdrop_path;
    },
    mediaSource() {
      return getPersonalMediaSource(this.mediaType, this.mediaId);
    },
    activeSource() {
      return this.activeProviderId === "native" ? this.resolvedSource : this.mediaSource;
    },
    hasPersonalSource() {
      return !!this.mediaSource;
    },
    availableProviders() {
      const list = [];
      if (this.hasPersonalSource) {
        list.push({
          name: "My Library",
          id: "personal",
        });
      }
      return [...list, ...this.providers];
    },
    activeProviderName() {
      const p = this.availableProviders.find(prov => prov.id === this.activeProviderId);
      return p ? p.name : "";
    },
    showNativePlayer() {
      return (this.activeProviderId === "native" && !this.fallbackIframeUrl) || (this.activeProviderId === "personal" &&
             this.mediaSource &&
             this.mediaSource.sourceType === "video");
    },
    activeIframeUrl() {
      return this.activeProviderId === "personal" && this.mediaSource?.sourceType === "embed"
        ? this.mediaSource.sourceUrl
        : "";
    },
    currentEpisodeName() {
      if (!this.episodes.length) return "";
      const ep = this.episodes.find(e => e.episode_number === this.selectedEpisode);
      return ep ? ep.name : "";
    },
    hasNextEpisode() {
      if (this.mediaType !== "tv" || !this.episodes.length) return false;
      const lastEpNum = this.episodes[this.episodes.length - 1].episode_number;
      return this.selectedEpisode < lastEpNum;
    },
    nextEpisode() {
      if (this.mediaType !== "tv" || !this.episodes.length) return null;
      return this.episodes.find(e => e.episode_number === this.selectedEpisode + 1);
    },
    nextEpisodeName() {
      return this.nextEpisode ? this.nextEpisode.name : "Next Episode";
    },
    nextEpisodeStill() {
      if (this.nextEpisode && this.nextEpisode.still_path) {
        return `https://image.tmdb.org/t/p/w300/${this.nextEpisode.still_path}`;
      }
      return this.backdropPath;
    },
    seasonOptions() {
      if (!this.media || !this.media.seasons) {
        return [{ text: `Season ${this.selectedSeason}`, value: this.selectedSeason }];
      }
      const valid = this.media.seasons
        .filter(s => s.season_number > 0)
        .map(s => ({
          text: s.name || `Season ${s.season_number}`,
          value: s.season_number,
        }))
        .sort((a, b) => a.value - b.value);
      return valid.length > 0 ? valid : [{ text: `Season ${this.selectedSeason}`, value: this.selectedSeason }];
    },
    continueWatchingEntry() {
      return this.$store.getters.continueWatchingItemByKey(
        this.mediaType,
        this.mediaId,
      );
    }
  },
  watch: {
    activeProviderId(newVal) {
      if (newVal && newVal !== "personal") {
        try {
          localStorage.setItem("preferred_stream_server", newVal);
        } catch (e) {
          // ignore storage error
        }
      }
      this.startBufferingCheck();
      if (!this.loading) this.preparePlayback();
    },
    $route(to, from) {
      if (to.path !== from.path && to.name === 'watch') this.loadPlayDetails();
    },
  },
  beforeRouteLeave(to, from, next) {
    this.saveCurrentProgress();
    next();
  },
  beforeRouteUpdate(to, from, next) {
    if (to.path !== from.path) this.saveCurrentProgress();
    next();
  },
  async mounted() {
    window.addEventListener("pagehide", this.saveCurrentProgress);
    window.addEventListener("message", this.handleFallbackPlayerMessage);
    document.addEventListener("visibilitychange", this.saveWhenHidden);
    await this.loadPlayDetails();
    this.resetControlsTimer();
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("remote-media", this.handleKeyDown);
  },
  beforeDestroy() {
    clearTimeout(this.recoveryTimer);
    this.hasRestoredPosition = false;
    window.removeEventListener("pagehide", this.saveCurrentProgress);
    window.removeEventListener("message", this.handleFallbackPlayerMessage);
    document.removeEventListener("visibilitychange", this.saveWhenHidden);
    this.disposePlayback();
    this.clearBufferingCheck();
    this.clearCountdown();
    if (this.switchToastTimer) clearTimeout(this.switchToastTimer);
    if (this.controlsTimer) clearTimeout(this.controlsTimer);
    if (this.seekIndicatorTimer) clearTimeout(this.seekIndicatorTimer);
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("remote-media", this.handleKeyDown);
  },
  methods: {
    saveWhenHidden() {
      if (document.visibilityState === 'hidden') this.saveCurrentProgress();
    },
    disposePlayback() {
      if (this.sourceRequest) { this.sourceRequest.abort(); this.sourceRequest = null; }
      if (this.hlsPlayer) { this.hlsPlayer.destroy(); this.hlsPlayer = null; }
      this.fallbackIframeUrl = "";
      this.fallbackProgress = null;
    },
    setQuality() { if (this.hlsPlayer) this.hlsPlayer.currentLevel = this.quality; },
    recoverStream() {
      if (this._isDestroyed || this.recoveryTimer || this.fallbackIframeUrl) return;
      this.saveCurrentProgress();
      if (this.recoveryAttempts >= 2) {
        this.streamError = '';
        if (this.activeProviderId === 'native' && this.openFallbackPlayer()) return;
        this.streamError = 'The stream stopped. Retry to continue from your saved position.';
        return;
      }
      this.recoveryAttempts++;
      this.streamError = 'Reconnecting to the stream…';
      this.recoveryTimer = setTimeout(() => { this.recoveryTimer = null; this.preparePlayback(true); }, 1500 * this.recoveryAttempts);
    },
    async preparePlayback(recovering = false) {
      this.saveCurrentProgress();
      if (recovering !== true) this.recoveryAttempts = 0;
      clearTimeout(this.recoveryTimer); this.recoveryTimer = null;
      this.qualityLevels = []; this.quality = -1;
      this.hasRestoredPosition = false;
      this.disposePlayback();
      this.streamError = "";
      this.sourceLoading = false;
      this.playbackFinished = false;
      this.resumeTarget = 0;
      this.triedEmbeds = [];
      this.clearCountdown();
      this.lastTrackedSecond = -15;
      this.resolvedSource = null;
      if (this.activeProviderId === "native") {
        const controller = new AbortController();
        this.sourceRequest = controller;
        this.sourceLoading = true;
        const deadline = setTimeout(() => {
          if (!controller.signal.aborted && this.sourceRequest === controller) {
            controller.abort();
            this.sourceLoading = false;
            this.recoverStream();
          }
        }, 15000);
        try {
          const query = new URLSearchParams({ type: this.mediaType, id: this.mediaId,
            season: this.selectedSeason, episode: this.selectedEpisode });
          const response = await fetch(`/api/stream?${query}`, { signal: controller.signal });
          const source = await response.json();
          if (controller.signal.aborted) return;
          if (!response.ok) {
            if (source.code === 'provider_denied' && this.openFallbackPlayer()) return;
            throw new Error(source.message || 'This stream is unavailable.');
          }
          this.resolvedSource = source;
        } catch (error) {
          if (!controller.signal.aborted) this.recoverStream();
          return;
        } finally {
          clearTimeout(deadline);
          if (!controller.signal.aborted) this.sourceLoading = false;
        }
      }
      await this.$nextTick();
      const player = this.$refs.player;
      const source = this.activeSource;
      if (!player || !source || this._isDestroyed) return;
      this.needsGesture = false;
      enableSound(player);
      const isHls = source.mimeType?.includes('mpegurl') || /\.m3u8(?:\?|$)/i.test(source.sourceUrl);
      if (!isHls) { player.src = source.sourceUrl; return; }
      const { default: Hls } = await import('hls.js');
      if (this._isDestroyed || player !== this.$refs.player || source !== this.activeSource) return;
      if (!Hls.isSupported()) {
        if (player.canPlayType('application/vnd.apple.mpegurl')) player.src = source.sourceUrl;
        else this.streamError = 'This browser cannot play the stream. Try Safari, Chrome or Edge.';
        return;
      }
      const hls = new Hls({ maxBufferLength: 30 });
      this.hlsPlayer = hls;
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (this.hlsPlayer !== hls) return;
        this.qualityLevels = hls.levels.map((level, index) => ({ index, label: level.height ? `${level.height}p` : `${Math.round(level.bitrate / 1000)} kbps` }));
      });
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal && this.hlsPlayer === hls) {
          hls.destroy(); this.hlsPlayer = null; this.recoverStream();
        }
      });
      hls.loadSource(source.sourceUrl);
      hls.attachMedia(player);
    },
    handleNativeError() {
      if (!this.sourceLoading) this.recoverStream();
    },
    openFallbackPlayer(alternate) {
      const playerUrl = providerRoomUrl(this.mediaType, this.mediaId, this.selectedSeason, this.selectedEpisode);
      if (!playerUrl) return false;
      const saved = this.continueWatchingEntry;
      const sameEpisode = this.mediaType !== 'tv' || (Number(saved?.season) === this.selectedSeason && Number(saved?.episode) === this.selectedEpisode);
      const savedTime = sameEpisode ? Math.floor(Number(saved?.currentTime) || 0) : 0;
      const duration = Number(saved?.duration);
      this.fallbackStartAt = Math.max(0, duration > 0 ? Math.min(savedTime, Math.floor(duration - 5)) : savedTime);
      if (alternate === undefined) alternate = preferAlternate(playerUrl);
      this.triedEmbeds.push(alternate);
      this.alternateServer = alternate;
      const url = playbackUrl(playerUrl, alternate, window.location?.origin);
      // A phone command cannot grant sound permission inside a TV iframe.
      const classes = window.document?.documentElement.classList;
      const tapToPlay = window.matchMedia('(max-width: 600px), (pointer: coarse)').matches ||
        classes?.contains('tv-mode') || classes?.contains('using-remote') || false;
      url.searchParams.set('autoplay', alternate ? '1' : (tapToPlay ? 'false' : 'true'));
      if (this.fallbackStartAt > 0) url.searchParams.set('startAt', this.fallbackStartAt);
      this.remotePaused = tapToPlay;
      this.fallbackIframeUrl = url.href;
      return true;
    },
    handleFallbackPlayerMessage(event) {
      if (this.playbackFinished) return;
      if (this.fallbackIframeUrl && !this.alternateServer &&
          failedEmbed(event, this.$refs.fallbackPlayer, window.location?.origin)) return this.nextServer(true);
      if (!this.fallbackIframeUrl || event.origin !== new URL(this.fallbackIframeUrl).origin ||
          event.source !== this.$refs.fallbackPlayer?.contentWindow) return;
      let message = event.data;
      if (typeof message === 'string') {
        try { message = JSON.parse(message); } catch (_) { return; }
      }
      const data = playerEvent(message);
      if (!data ||
          !['play', 'pause', 'seeked', 'timeupdate', 'ended'].includes(data.event)) return;
      const { currentTime, duration } = data;
      if (!confirmedPosition(currentTime, duration, this.fallbackProgress ? 0 : this.fallbackStartAt)) return;
      if (data.event === 'timeupdate' && currentTime > this.fallbackStartAt + 1) {
        rememberPlayer(providerRoomUrl(this.mediaType, this.mediaId, this.selectedSeason, this.selectedEpisode), this.alternateServer);
      }
      if (data.event === 'ended') {
        this.fallbackProgress = null;
        this.handlePlaybackEnded();
        return;
      }
      if (data.event === 'pause' || data.event === 'play' || data.event === 'timeupdate') this.remotePaused = data.event === 'pause';
      this.fallbackProgress = { currentTime, duration };
      const second = Math.floor(currentTime);
      if (data.event === 'timeupdate' && Math.abs(second - this.lastTrackedSecond) < 15) return;
      this.lastTrackedSecond = second;
      this.recordContinueWatching({ ...this.fallbackProgress });
    },
    saveCurrentProgress() {
      if (this.playbackFinished) return;
      if (this.fallbackProgress) {
        this.recordContinueWatching({ ...this.fallbackProgress });
        return;
      }
      const player = this.$refs.player;
      if (!player || !player.readyState || !this.hasRestoredPosition || player.ended || player.seeking) return;
      if (this.resumeTarget && !confirmedPosition(player.currentTime, player.duration, this.resumeTarget)) return;
      this.resumeTarget = 0;
      this.recordContinueWatching({ currentTime: player.currentTime, duration: player.duration });
    },
    async loadPlayDetails() {
      this.hasRestoredPosition = false;
      this.disposePlayback();
      this.loading = true;
      this.errorMessage = "";
      this.hasRestoredPosition = false;
      this.autoplayCancelled = false;
      this.showNextEpisodeCountdown = false;
      this.clearCountdown();

      // Start with the native source before trying embedded playback.
      this.activeProviderId = this.hasPersonalSource
        ? "personal"
        : "native";

      const digitalRelease = this.hasPersonalSource ? '' : upcomingDigitalRelease(this.mediaType, this.mediaId);
      if (digitalRelease) {
        this.errorMessage = `Digital release ${digitalRelease}. This movie isn’t available to play here yet.`;
        this.loading = false;
        return;
      }

      try {
        const response = await this.$http.get(`/${this.mediaType}/${this.mediaId}`);
        this.media = response.data;

        // Parse Episode bounds for TV
        if (this.mediaType === "tv") {
          const querySeason = Number(this.$route.query.season);
          const queryEpisode = Number(this.$route.query.episode);
          const savedSeason = this.continueWatchingEntry ? this.continueWatchingEntry.season : null;
          const savedEpisode = this.continueWatchingEntry ? this.continueWatchingEntry.episode : null;

          if (querySeason > 0 && Number.isInteger(querySeason)) {
            this.selectedSeason = querySeason;
            this.selectedEpisode = queryEpisode > 0 && Number.isInteger(queryEpisode) ? queryEpisode : 1;
          } else if (savedSeason) {
            this.selectedSeason = Number(savedSeason);
            this.selectedEpisode = savedEpisode ? Number(savedEpisode) : 1;
          } else {
            this.selectedSeason = 1;
            this.selectedEpisode = 1;
          }

          await this.fetchEpisodes();
        }

        if (this.activeIframeUrl) this.recordContinueWatching();
      } catch (error) {
        this.errorMessage = "Unable to start stream at this moment.";
        console.error("Watch loading failed:", error);
      } finally {
        this.loading = false;
      }
      if (!this.errorMessage) await this.preparePlayback();
    },
    async fetchEpisodes() {
      try {
        const response = await this.$http.get(
          `/tv/${this.mediaId}/season/${this.selectedSeason}`
        );
        this.episodes = response.data.episodes || [];
      } catch (error) {
        console.error("Failed to load episodes in WatchView:", error);
        this.episodes = [];
      }
    },
    goBack() {
      const backPath = this.mediaType === "tv" ? `/show/${this.mediaId}` : `/movie/${this.mediaId}`;
      this.$router.push(backPath).catch(() => {});
    },
    playEpisode(episodeNum) {
      this.saveCurrentProgress();
      this.fallbackProgress = null;
      this.hasRestoredPosition = false;
      this.selectedEpisode = episodeNum;
      this.autoplayCancelled = false;
      this.showNextEpisodeCountdown = false;
      this.clearCountdown();
      if (this.activeIframeUrl) this.recordContinueWatching();
      this.startBufferingCheck();
      this.updateUrlParams();
      this.preparePlayback();
    },
    playNextEpisode() {
      if (this.hasNextEpisode) {
        this.playEpisode(this.selectedEpisode + 1);
      }
    },
    updateUrlParams() {
      const query = {
        ...this.$route.query,
        season: String(this.selectedSeason),
        episode: String(this.selectedEpisode),
      };
      this.$router.replace({ query }).catch(() => {});
    },
    handleLoadedMetadata() {
      const player = this.$refs.player;
      if (!player || this.hasRestoredPosition) return;

      const saved = this.continueWatchingEntry;
      const sameEpisode = this.mediaType !== 'tv' || (Number(saved?.season) === this.selectedSeason && Number(saved?.episode) === this.selectedEpisode);
      const savedTime = sameEpisode && saved ? saved.currentTime : 0;
      if (!Number.isFinite(player.duration) || player.duration <= 0) return;
      if (savedTime > 0) {
        this.resumeTarget = Math.min(savedTime, Math.max(player.duration - 1, 0));
        player.currentTime = this.resumeTarget;
      }
      this.hasRestoredPosition = true;
      if (player.paused) this.playNative();
    },
    async playNative() {
      const player = this.$refs.player;
      if (!player) return;
      if (this.needsGesture) enableSound(player);
      try {
        await player.play();
      } catch (error) {
        if (player === this.$refs.player && error.name === 'NotAllowedError') {
          this.needsGesture = true;
          this.$nextTick(() => this.$el.querySelector('.sound-start')?.focus());
        }
      }
    },
    handlePlay() {
      this.playbackFinished = false;
      this.needsGesture = false;
      const player = this.$refs.player;
      if (!this.hasRestoredPosition || !player) return;
      this.saveCurrentProgress();
      this.clearBufferingCheck();
    },
    handleTimeUpdate() {
      const player = this.$refs.player;
      if (!player || !this.hasRestoredPosition) return;

      if (player.seeking || (this.resumeTarget && !confirmedPosition(player.currentTime, player.duration, this.resumeTarget))) return;
      this.resumeTarget = 0;
      // Media time freezes during pauses and stalls, and follows seeks.
      const timeLeft = player.duration - player.currentTime;
      this.showNextEpisodeCountdown = this.mediaType === 'tv' && this.hasNextEpisode &&
        !this.autoplayCancelled && timeLeft > 0 && timeLeft <= 15;
      if (this.showNextEpisodeCountdown) this.countdownSeconds = Math.ceil(timeLeft);
      if (this.playbackFinished || player.ended) return;
      const currentSecond = Math.floor(player.currentTime || 0);
      if (currentSecond > 0 && Math.abs(currentSecond - this.lastTrackedSecond) < 15) {
        return;
      }

      this.lastTrackedSecond = currentSecond;
      this.recordContinueWatching({
        currentTime: player.currentTime,
        duration: player.duration,
      });
    },
    handlePlaybackEnded() {
      if (this.playbackFinished) return;
      this.playbackFinished = true;
      this.clearCountdown();
      this.$store.dispatch("removeContinueWatching", `${this.mediaType}-${this.mediaId}`);
      this.$store.dispatch("markAsWatched", {
        mediaType: this.mediaType,
        mediaId: this.mediaId,
        title: this.media.title || this.media.name,
      });
      if (this.mediaType === "tv" && this.hasNextEpisode && !this.autoplayCancelled) {
        this.triggerNextEpisodeNow();
      }
    },
    recordContinueWatching({ currentTime = null, duration = null } = {}) {
      const isPublicEmbed = !this.showNativePlayer && !this.fallbackIframeUrl;
      const saved = this.continueWatchingEntry;
      const sameEpisode = this.mediaType !== 'tv' || (Number(saved?.season) === this.selectedSeason && Number(saved?.episode) === this.selectedEpisode);
      currentTime = currentTime ?? (sameEpisode ? saved?.currentTime || 0 : 0);
      duration = duration ?? (sameEpisode ? saved?.duration || 0 : 0);
      let progressPercent = 0;
      let playbackLabel = "Continue Watching";

      if (isPublicEmbed) {
        if (this.mediaType === "tv") {
          playbackLabel = `S${this.selectedSeason}:E${this.selectedEpisode}`;
        } else {
          playbackLabel = "Watch Now";
        }
      } else {
        progressPercent = duration > 0 ? Math.round((currentTime / duration) * 100) : 0;
        progressPercent = Math.min(99, progressPercent);
        playbackLabel = progressPercent > 0 ? `Resume ${progressPercent}%` : "Continue Watching";
      }

      this.$store.dispatch("recordContinueWatching", {
        mediaType: this.mediaType,
        mediaId: this.mediaId,
        title: this.media.title || this.media.name,
        posterPath: this.media.poster_path || "",
        backdropPath: this.media.backdrop_path || "",
        voteAverage: this.media.vote_average || 0,
        playbackLabel,
        currentTime: isPublicEmbed ? 0 : currentTime,
        duration: isPublicEmbed ? 0 : duration,
        progressPercent,
        season: this.mediaType === "tv" ? this.selectedSeason : undefined,
        episode: this.mediaType === "tv" ? this.selectedEpisode : undefined,
      });
    },
    
    // Netflix Autoplay Countdown Methods
    clearCountdown() {
      this.showNextEpisodeCountdown = false;
    },
    cancelAutoplay() {
      this.clearCountdown();
      this.autoplayCancelled = true;
    },
    triggerNextEpisodeNow() {
      this.clearCountdown();
      this.playNextEpisode();
    },

    // Server Buffering Timeout Logic (Manual switch preferred over forced interruptions)
    startBufferingCheck() {
      this.clearBufferingCheck();
    },
    clearBufferingCheck() {
      if (this.bufferingTimeout) {
        clearTimeout(this.bufferingTimeout);
        this.bufferingTimeout = null;
      }
    },
    handleVideoWaiting() {
      this.clearBufferingCheck();
      const video = this.$refs.player;
      this.bufferingTimeout = setTimeout(() => {
        if (video && video === this.$refs.player && !video.paused && video.readyState < 3) this.recoverStream();
      }, 20000);
    },
    handleIframeLoaded() {
      this.clearBufferingCheck();
    },
    nextServer(failed = false) {
      if (this.activeProviderId !== 'native') return;
      const alternate = !!this.fallbackIframeUrl;
      const preferred = preferAlternate(providerRoomUrl(this.mediaType, this.mediaId, this.selectedSeason, this.selectedEpisode));
      const next = nextEmbed(alternate ? this.alternateServer : null, preferred, this.triedEmbeds);
      if (next === undefined && failed !== true) return this.preparePlayback();
      this.saveCurrentProgress();
      clearTimeout(this.recoveryTimer);
      this.recoveryTimer = null;
      this.clearBufferingCheck();
      this.disposePlayback();
      this.hasRestoredPosition = false;
      this.sourceLoading = false;
      this.streamError = '';
      this.qualityLevels = [];
      if (next === undefined) {
        this.streamError = 'No more servers available. Retry to check again.';
        return;
      }
      this.openFallbackPlayer(next);
      this.switchToastMessage = 'Trying server ' + (alternate ? '3' : '2');
      this.showSwitchToast = true;
      clearTimeout(this.switchToastTimer);
      this.switchToastTimer = setTimeout(() => { this.showSwitchToast = false; }, 3000);
    },

    // Native Video Controls (seeking)
    seek(secs) {
      const player = this.$refs.player;
      if (player) {
        player.currentTime = Math.max(0, Math.min(player.duration || 0, player.currentTime + secs));
      }
    },
    handleKeyDown(e) {
      const action = mediaAction(e);
      if (action === 'nextServer') return this.nextServer();
      if (action) {
        this.resetControlsTimer();
        const player = this.$refs.player;
        const delta = action === 'rewind' ? -10 : action === 'forward' ? 10 : 0;
        if (player) {
          if (delta) this.triggerQuickSeek(delta);
          else if (action === 'play' || (action === 'toggle' && player.paused)) this.playNative();
          else player.pause();
        } else if (this.fallbackIframeUrl) {
          const url = new URL(this.fallbackIframeUrl);
          if (this.alternateServer) {
            const command = delta ? (delta > 0 ? 'seek+10' : 'seek-10') :
              (action === 'toggle' ? (this.remotePaused ? 'play' : 'pause') : action);
            if (!delta) this.remotePaused = command === 'pause';
            this.$refs.fallbackPlayer?.contentWindow.postMessage({ player:true, action:command }, url.origin);
            return;
          }
          const position = this.fallbackProgress?.currentTime ?? this.fallbackStartAt;
          this.fallbackStartAt = Math.max(0, Math.floor(position + delta));
          this.fallbackProgress = null;
          url.searchParams.set('startAt', this.fallbackStartAt);
          const play = delta ? !this.remotePaused : action === 'play' || (action === 'toggle' && this.remotePaused);
          this.remotePaused = !play;
          url.searchParams.set('autoplay', String(play));
          this.fallbackIframeUrl = url.href;
        }
        return;
      }
      if (e.defaultPrevented || e.target?.closest?.('button,a,select,[role="button"]')) return;
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") {
        return;
      }

      if (this.showNativePlayer) {
        const player = this.$refs.player;
        if (!player) return;

        if (e.key === "ArrowLeft") {
          e.preventDefault();
          this.triggerQuickSeek(-10);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          this.triggerQuickSeek(10);
        } else if (e.key === " ") {
          e.preventDefault();
          if (player.paused) {
            this.playNative();
          } else {
            player.pause();
          }
        }
      }
    },

    // In-Player Quick Episode Drawer & Seeking Methods
    toggleEpisodeDrawer() {
      this.showEpisodeDrawer = !this.showEpisodeDrawer;
      if (this.showEpisodeDrawer) {
        this.resetControlsTimer();
      }
    },
    async handleSeasonChange(newSeason) {
      this.selectedSeason = Number(newSeason);
      this.loadingSeasonEpisodes = true;
      await this.fetchEpisodes();
      this.loadingSeasonEpisodes = false;
      if (this.episodes.length > 0) {
        this.playEpisode(this.episodes[0].episode_number);
      }
    },
    selectDrawerEpisode(episodeNum) {
      this.playEpisode(episodeNum);
      this.showEpisodeDrawer = false;
    },
    episodeStillUrl(stillPath) {
      if (stillPath) {
        return `https://image.tmdb.org/t/p/w300/${stillPath}`;
      }
      return this.backdropPath || "";
    },
    triggerQuickSeek(secs) {
      this.seek(secs);
      if (secs < 0) {
        this.showRewindIndicator = true;
        this.showForwardIndicator = false;
      } else {
        this.showForwardIndicator = true;
        this.showRewindIndicator = false;
      }
      if (this.seekIndicatorTimer) clearTimeout(this.seekIndicatorTimer);
      this.seekIndicatorTimer = setTimeout(() => {
        this.showRewindIndicator = false;
        this.showForwardIndicator = false;
      }, 750);
      this.resetControlsTimer();
    },
    resetControlsTimer() {
      this.controlsHidden = false;
      if (this.controlsTimer) clearTimeout(this.controlsTimer);
      if (!this.showEpisodeDrawer) {
        this.controlsTimer = setTimeout(() => {
          this.controlsHidden = true;
        }, 4000);
      }
    }
  }
};
</script>

<style scoped>
.stream-status { position: absolute; inset: 0; z-index: 4; display: flex; flex-direction: column; justify-content: center; align-items: center; padding: 24px; text-align: center; background: #05070de6; color: #dce6f0; }
.watch-theater-view {
  background: #000000;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  position: fixed;
  inset: 0;
  z-index: 9999;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.full-screen-loader,
.full-screen-error {
  width: 100%;
  height: 100%;
  background: #000000;
  display: flex;
  justify-content: center;
  align-items: center;
}

.theater-player-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  position: relative;
}

/* Floating controls bar at the top */
.theater-control-bar {
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0.9) 0%, rgba(0, 0, 0, 0) 100%);
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 10;
  transition: opacity 0.4s ease;
}

.theater-control-bar.controls-hidden:not(:focus-within) {
  opacity: 0;
  pointer-events: none;
}

.back-btn {
  background: rgba(255, 255, 255, 0.08) !important;
  backdrop-filter: blur(8px);
}

.media-title {
  font-size: 1.15rem;
  line-height: 1.2;
}

.theater-server-toggle {
  background-color: rgba(255, 255, 255, 0.08) !important;
  border-radius: 8px;
  padding: 2px;
  backdrop-filter: blur(8px);
}

.theater-server-toggle .v-btn {
  color: rgba(255, 255, 255, 0.7) !important;
  border-radius: 6px !important;
  border: none !important;
}

.theater-server-toggle .v-btn--active {
  background-color: #ff5252 !important;
  color: white !important;
}

/* Immersive video wrapper */
.theater-playback-area {
  flex: 1;
  width: 100%;
  height: 100%;
  background: #000000;
  display: flex;
  justify-content: center;
  align-items: center;
}

.native-theater-wrapper .sound-start { position: absolute; z-index: 10; }

.native-theater-wrapper {
  width: 100%;
  height: 100%;
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
}

.iframe-theater-wrapper {
  width: 100%;
  height: 100%;
}

.theater-video-player,
.theater-iframe {
  width: 100%;
  height: 100%;
  border: 0;
  background: #000000;
  display: block;
}

/* Native Video seek overlay */
.theater-seek-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.25s ease;
  background: rgba(0, 0, 0, 0.2);
}

.native-theater-wrapper:hover .theater-seek-overlay {
  opacity: 1;
}

.seek-btn {
  pointer-events: auto;
  background: rgba(8, 10, 18, 0.6) !important;
  backdrop-filter: blur(6px);
  transition: transform 0.2s ease !important;
}

.seek-btn:hover {
  transform: scale(1.1) !important;
  background: rgba(8, 10, 18, 0.8) !important;
}

/* Netflix-Style Autoplay Countdown Overlay Card */
.netflix-autoplay-overlay {
  position: absolute;
  bottom: 80px;
  right: 24px;
  z-index: 100;
  width: 290px;
  background: rgba(14, 17, 26, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 12px;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(10px);
  pointer-events: auto;
}

.theater-tip {
  background: rgba(0, 0, 0, 0.88);
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 10;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(8px);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.5s ease, transform 0.5s ease;
}

.fade-enter,
.fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

.theater-switch-toast {
  position: absolute;
  top: 75px;
  right: 24px;
  z-index: 100;
  background: rgba(14, 18, 30, 0.95);
  border: 1px solid rgba(0, 229, 255, 0.35);
  border-radius: 999px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(10px);
  pointer-events: none;
}

.gap-2 {
  gap: 8px;
}

.gap-4 {
  gap: 16px;
}

.min-w-0 {
  min-width: 0;
}

.max-w-250 {
  max-width: 250px;
}

@media (max-width: 600px) {
  .netflix-autoplay-overlay {
    right: 12px;
    left: 12px;
    bottom: 70px;
    width: auto;
  }
}

@media (max-width: 600px), (pointer: coarse) {
  .theater-control-bar {
    position: relative;
    flex-shrink: 0;
  }

  .theater-control-bar.controls-hidden:not(:focus-within) {
    opacity: 1;
    pointer-events: auto;
  }

  .theater-playback-area {
    position: relative;
    min-height: 0;
  }
}

.episode-drawer-btn {
  background: rgba(255, 255, 255, 0.08) !important;
  border: 1px solid rgba(255, 255, 255, 0.15) !important;
  border-radius: 8px !important;
  backdrop-filter: blur(8px);
}

/* Slide-out Episode Drawer */
.theater-episode-drawer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 380px;
  max-width: 88vw;
  z-index: 200;
  background: rgba(10, 14, 24, 0.96);
  border-left: 1px solid rgba(0, 229, 255, 0.2);
  box-shadow: -10px 0 40px rgba(0, 0, 0, 0.85);
  backdrop-filter: blur(20px);
  display: flex;
  flex-direction: column;
}

.theater-drawer-backdrop {
  position: absolute;
  inset: 0;
  z-index: 190;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(2px);
}

.drawer-header {
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.drawer-episode-list {
  flex: 1;
  overflow-y: auto;
}

.drawer-episode-item {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 10px;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
}

.drawer-episode-item:hover {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(0, 229, 255, 0.3);
  transform: translateX(-2px);
}

.active-episode-item {
  background: rgba(0, 229, 255, 0.1) !important;
  border-color: rgba(0, 229, 255, 0.5) !important;
}

.drawer-ep-thumb-wrapper {
  position: relative;
  flex-shrink: 0;
}

.drawer-thumb-playing {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
}

.drawer-playing-chip {
  background: #00E5FF;
  color: #000;
  font-size: 0.65rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 4px;
  text-transform: uppercase;
}

/* Quick seek feedback animations */
.quick-seek-feedback {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.7);
  padding: 16px 20px;
  border-radius: 16px;
  pointer-events: none;
  z-index: 50;
  backdrop-filter: blur(6px);
}

.rewind-feedback {
  left: 20%;
}

.forward-feedback {
  right: 20%;
}

/* Drawer slide transitions */
.drawer-slide-enter-active,
.drawer-slide-leave-active {
  transition: transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
}

.drawer-slide-enter,
.drawer-slide-leave-to {
  transform: translateX(100%);
}
</style>
