<template>
  <v-app class="app-shell">
    <cinema-atmosphere :quiet="!!$route.meta.hideNav" />
    <nav-bar v-if="!$route.meta.hideNav" />

    <v-main class="shell-main">
      <transition name="cinema-page" mode="out-in">
        <router-view />
      </transition>
    </v-main>
    <foo-ter v-if="!$route.meta.hideFooter" />

    <!-- First-Time Visitor Identification Dialog -->
    <identity-onboarding-dialog />

    <!-- Profile Icon Selector Dialog -->
    <user-icon-selector-dialog />
    <PartnerNotice v-if="$route.path !== '/remote'" />
    <TVPairing v-if="$route.path !== '/remote'" />
  </v-app>
</template>

<script>
import FooTer from "./components/FooTer.vue";
import NavBar from "./components/NavBar.vue";
import IdentityOnboardingDialog from "./components/IdentityOnboardingDialog.vue";
import UserIconSelectorDialog from "./components/UserIconSelectorDialog.vue";
import CinemaAtmosphere from "./components/CinemaAtmosphere.vue";
import "./styles/cinematic-motion.css";
import { onDirection } from './services/tvNavigation';
import { syncHistory } from './services/historySync';
import firebaseSync from '@/services/firebaseSync';
import { AVATAR_STORAGE_KEY, readAvatars } from '@/services/profileAvatars';

export default {
  name: "App",
  components: {
    NavBar,
    FooTer,
    IdentityOnboardingDialog,
    UserIconSelectorDialog,
    CinemaAtmosphere,
    PartnerNotice: () => import('./components/PartnerNotice.vue'),
    TVPairing: () => import('./components/TVPairing.vue'),
  },

  data: () => ({ stopAvatarSync: null, stopPresence: null, stopPresenceSync: null, stopConnection: null }),
  watch: {
    '$route.fullPath'() {
      if (this.$route.path === '/remote' || !this.stopPresence) this.startPresence();
      else this.updateActivity();
    }
  },
  mounted() {
    if (/SmartTV|Smart-TV|HbbTV|Android TV|AFT\w+|GoogleTV|Tizen|Web0S|WebOS/i.test(navigator.userAgent)) {
      document.documentElement.classList.add('tv-mode');
    }
    window.addEventListener('keydown', onDirection, true);
    this.stopAvatarSync = firebaseSync.subscribeToProfileAvatars(this.receiveAvatars);
    window.addEventListener('storage', this.receiveAvatarStorage);
    this.stopPresenceSync = firebaseSync.subscribeToPresence(value => this.$store.commit('SET_PRESENCE', value));
    this.stopConnection = firebaseSync.subscribeToConnection(value => this.$store.commit('SET_PRESENCE_CONNECTED', value));
    this.startPresence();
    window.addEventListener('user-identity-changed', this.startPresence);
    document.addEventListener('visibilitychange', this.startPresence);
    window.addEventListener('pagehide', this.endPresence);
    window.addEventListener('pageshow', this.startPresence);
    window.addEventListener('player-readiness', this.updateReadiness);
    window.addEventListener('room-activity-changed', this.updateActivity);
  },
  beforeDestroy() {
    window.removeEventListener('keydown', onDirection, true);
    this.stopHistory?.();
    if (this.stopAvatarSync) this.stopAvatarSync();
    window.removeEventListener('storage', this.receiveAvatarStorage);
    this.endPresence();
    if (this.stopPresenceSync) this.stopPresenceSync();
    if (this.stopConnection) this.stopConnection();
    window.removeEventListener('user-identity-changed', this.startPresence);
    document.removeEventListener('visibilitychange', this.startPresence);
    window.removeEventListener('pagehide', this.endPresence);
    window.removeEventListener('pageshow', this.startPresence);
    window.removeEventListener('player-readiness', this.updateReadiness);
    window.removeEventListener('room-activity-changed', this.updateActivity);
  },
  methods: {
    endPresence() { if (this.stopPresence) this.stopPresence(); this.stopPresence = null; },
    startPresence(event) {
      if (document.hidden || this.$route.path === '/remote') return this.endPresence();
      const user = typeof event?.detail === 'string' ? event.detail : localStorage.getItem('our_view_user');
      if (this.stopPresence && this.presenceUser === user) return;
      this.endPresence();
      this.presenceUser = user;
      if (['Timi','Ejay'].includes(user) && user !== this.historyUser) {
        this.stopHistory?.();
        this.historyUser = user;
        this.stopHistory = syncHistory(this.$store, firebaseSync, user);
      }
      this.roomActivity = this.currentActivity(this.roomActivity?.room && this.$route.path === '/our-view' ? {detail:this.roomActivity} : null);
      this.stopPresence = firebaseSync.trackPresence(user, this.roomActivity);
    },
    currentActivity(event) {
      const room = this.$route.path === '/our-view' ? this.$route.query.room || 'date-night' : '';
      const tab = event?.detail?.tab || this.$route.query.tab || 'watch';
      const game = event?.detail?.game || localStorage.getItem(`last-game:${room}`) || 'whot';
      const games = { whot: 'WHOT!', crossword: 'Crossword Go', wordDuel: 'Word Duel', scrabble: 'Words with Friends', chess: 'Chess' };
      const label = room ? (tab === 'games' ? `Playing ${games[game] || 'games'}` : ({ watch: 'In the cinema', queue: 'Choosing a movie', dice: 'Picking a movie' }[tab] || 'In the room')) : 'Browsing';
      const player = tab === 'watch' && room === this.readiness?.room ? this.readiness : null;
      return { room, tab, game, label, player };
    },
    updateReadiness(event) {
      this.readiness = event.detail;
      this.stopPresence?.update?.({ ...this.currentActivity(), ...this.roomActivity,
        player: this.roomActivity?.tab && this.roomActivity.tab !== 'watch' ? null : this.readiness });
    },
    updateActivity(event) {
      this.roomActivity = this.currentActivity(event);
      this.stopPresence?.update?.(this.roomActivity);
    },
    receiveAvatars(profiles) {
      Object.entries(profiles).forEach(([user, avatar]) => this.$store.commit('SET_PROFILE_AVATAR', { user, avatar }));
    },
    receiveAvatarStorage(event) { if (event.key === AVATAR_STORAGE_KEY) this.receiveAvatars(readAvatars()); },
  },
};
</script>

<style>
.using-remote .app-shell :focus { outline: 3px solid #ffce71 !important; outline-offset: -3px; scroll-margin: 86px 8px 60px; }
:root {
  --font-sans: "Geist", system-ui, sans-serif;
  --font-serif: "Lora", Georgia, serif;
}
/* Vuetify typography utilities carry their own font declaration. */
.v-application,
.v-application [class*="text-h"],
.v-application [class*="text-body"],
.v-application [class*="text-subtitle"],
.v-application .text-caption,
.v-application .text-overline,
.v-application .headline,
.v-application .title,
.v-application .subtitle-1,
.v-application .subtitle-2,
.v-application .body-1,
.v-application .body-2,
.v-application .caption,
.v-application .overline {
  font-family: var(--font-sans) !important;
}
.v-application :is(h1, h2, .page-title, .section-title, .media-title) {
  font-family: var(--font-serif) !important;
}
.app-shell {
  background: radial-gradient(
      circle at top left,
      rgba(229, 9, 20, 0.18),
      transparent 28%
    ),
    radial-gradient(
      circle at top right,
      rgba(17, 24, 39, 0.55),
      transparent 30%
    ),
    linear-gradient(180deg, #05070d 0%, #090d17 45%, #05070d 100%);
}

.shell-main {
  position: relative;
  z-index: 1;
}
.app-shell .compact-catalogue.row { display:grid; grid-template-columns:repeat(auto-fill,minmax(138px,1fr)); gap:10px; margin:0; }
.app-shell .compact-catalogue.row > div { max-width:none; min-width:0; padding:0 !important; }
.app-shell .compact-catalogue .media-card .card-title { padding:6px !important; flex-wrap:nowrap; align-items:center; }
.app-shell .compact-catalogue .title-text { font-size:13px; }
.app-shell .compact-catalogue .content-area { display:none; }
.app-shell .compact-catalogue .watchlist-btn { width:30px; height:30px; }
@media (max-width:500px) {
  .app-shell .compact-catalogue.row { grid-template-columns:repeat(3,minmax(0,1fr)); gap:7px; }
}
</style>
