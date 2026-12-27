<template>
  <nav>
    <v-app-bar app flat dark class="glass-nav px-4">
      <v-btn text class="ml-2 brand-btn text-none" to="/">
        <v-icon class="mr-2">mdi-movie-open</v-icon>
        Timi's Stream
      </v-btn>

      <v-spacer></v-spacer>

      <button ref="searchToggle" class="mobile-search-toggle" type="button"
        aria-label="Search movies and TV shows" aria-controls="mobile-search"
        :aria-expanded="String(mobileSearchOpen)" @click="openMobileSearch">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="7.25" />
          <path d="M16 16l5 5" />
        </svg>
      </button>
      <form id="mobile-search" ref="mobileForm" hidden role="search"
        @submit.prevent="triggerSearch" @keydown.esc.prevent="closeMobileSearch">
        <input ref="mobileInput" v-model="searchQuery" type="search" enterkeyhint="search"
          aria-label="Search movies and TV shows" placeholder="Movies and TV shows" />
        <button type="submit" :disabled="!searchQuery || !searchQuery.trim()">Search</button>
        <button type="button" aria-label="Close search" @click="closeMobileSearch">×</button>
      </form>

      <v-menu offset-y content-class="mobile-navigation-menu" max-height="80vh">
        <template #activator="{ on, attrs }">
          <v-btn class="mobile-navigation-toggle" icon aria-label="Open navigation" v-bind="attrs" v-on="on"><v-icon>mdi-menu</v-icon></v-btn>
        </template>
        <v-list dark aria-label="Main navigation">
          <v-list-item v-for="item in mobileLinks" :key="item.to" :to="item.to" exact>
            <v-list-item-icon><v-icon>{{ item.icon }}</v-icon></v-list-item-icon>
            <v-list-item-title>{{ item.label }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>

      <!-- search -->
      <v-text-field
        v-model="searchQuery"
        flat
        solo-inverted
        dense
        hide-details
        prepend-inner-icon="mdi-magnify"
        label="Search..."
        class="search-bar mr-4"
        clearable
        @keydown.enter="triggerSearch"
      ></v-text-field>

      <div class="nav-links d-flex align-center">
        <v-btn text class="ml-2 nav-link" :class="{ 'nav-link--active': isActive('/') }" to="/">Home</v-btn>
        <v-btn
          text
          class="ml-2 nav-link"
          :class="{ 'nav-link--active': isActive('/movies') }"
          to="/movies"
        >
          Movies
        </v-btn>
        <v-btn
          text
          class="ml-2 nav-link"
          :class="{ 'nav-link--active': isActive('/shows') }"
          to="/shows"
        >
          TV Shows
        </v-btn>
        <v-btn
          icon
          class="ml-2 nav-link dstv-nav-btn"
          :class="{ 'nav-link--active': isActive('/dstv') }"
          to="/dstv"
          title="DStv Stream"
        >
          <v-img
            src="https://cdn-1.webcatalog.io/catalog/dstv-now/dstv-now-icon-filled-256.png"
            max-width="32"
            max-height="32"
            contain
            class="rounded-lg"
          ></v-img>
        </v-btn>
        <!-- Views Dropdown (My View & Our View) -->
        <v-menu
          offset-y
          transition="slide-y-transition"
          content-class="views-menu-dropdown"
          rounded="lg"
          min-width="240"
        >
          <template #activator="{ on, attrs }">
            <v-btn
              text
              class="ml-2 nav-link views-nav-btn"
              :class="{ 'nav-link--active': isViewsActive }"
              v-bind="attrs"
              v-on="on"
            >
              <v-icon v-if="isActive('/our-view')" left x-small color="#00E5FF">mdi-account-group</v-icon>
              <span>{{ activeViewLabel }}</span>
              <v-icon right x-small class="ml-1">mdi-chevron-down</v-icon>
            </v-btn>
          </template>

          <v-list dark dense class="views-dropdown-list py-2">
            <v-list-item to="/my-view" :class="{ 'v-list-item--active': isActive('/my-view') }">
              <v-list-item-icon class="mr-3">
                <v-icon small color="white">mdi-view-grid-outline</v-icon>
              </v-list-item-icon>
              <v-list-item-content>
                <v-list-item-title class="font-weight-bold">My View</v-list-item-title>
                <v-list-item-subtitle class="caption grey--text">Personal Watchlist</v-list-item-subtitle>
              </v-list-item-content>
            </v-list-item>

            <v-list-item to="/our-view" :class="{ 'v-list-item--active': isActive('/our-view') && $route.query.tab !== 'games' }">
              <v-list-item-icon class="mr-3">
                <v-icon small color="#00E5FF">mdi-account-group</v-icon>
              </v-list-item-icon>
              <v-list-item-content>
                <v-list-item-title class="font-weight-bold cyan--text" style="color: #00E5FF;">Our View</v-list-item-title>
                <v-list-item-subtitle class="caption grey--text">Date Night & Watch Together</v-list-item-subtitle>
              </v-list-item-content>
            </v-list-item>

            <v-list-item to="/our-view?tab=games" :class="{ 'v-list-item--active': $route.path === '/our-view' && $route.query.tab === 'games' }">
              <v-list-item-icon class="mr-3">
                <v-icon small color="#E040FB">mdi-gamepad-variant</v-icon>
              </v-list-item-icon>
              <v-list-item-content>
                <v-list-item-title class="font-weight-bold" style="color: #E040FB;">Game Night 🎮</v-list-item-title>
                <v-list-item-subtitle class="caption grey--text">Cards, crosswords & word games</v-list-item-subtitle>
              </v-list-item-content>
            </v-list-item>

            <v-divider class="my-2"></v-divider>

            <v-list-item @click="copyInviteLink">
              <v-list-item-icon class="mr-3">
                <v-icon small color="#00E5FF">mdi-link-variant</v-icon>
              </v-list-item-icon>
              <v-list-item-content>
                <v-list-item-title class="font-weight-medium">Copy Invite Link</v-list-item-title>
                <v-list-item-subtitle class="caption grey--text">Date Night room link</v-list-item-subtitle>
              </v-list-item-content>
            </v-list-item>

            <v-divider class="my-2"></v-divider>

            <!-- Identity Switcher -->
            <div class="px-4 py-2">
              <div class="grey--text caption font-weight-bold mb-2">Watching as:</div>
              <v-btn-toggle
                v-model="currentUser"
                mandatory
                dense
                class="navbar-user-toggle d-flex"
                @change="switchUser"
              >
                <v-btn value="Timi" small class="text-none font-weight-bold flex-grow-1">
                  <v-icon x-small left color="#E040FB">{{ timiIcon }}</v-icon>
                  Timi
                </v-btn>
                <v-btn value="Ejay" small class="text-none font-weight-bold flex-grow-1">
                  <v-icon x-small left color="#00E5FF">{{ ejayIcon }}</v-icon>
                  Ejay
                </v-btn>
              </v-btn-toggle>
            </div>
          </v-list>
        </v-menu>
      </div>

      <!-- User Avatar with Profile Switcher Menu -->
      <v-menu offset-y transition="slide-y-transition" rounded="lg" min-width="180">
        <template #activator="{ on, attrs }">
          <v-btn icon class="ml-2" :title="`${currentUser} · ${$store.getters.isUserOnline(currentUser) ? 'Online' : 'Offline'}`" :aria-label="`${currentUser} profile menu`" v-bind="attrs" v-on="on">
          <v-badge
            bordered
            bottom
            :color="$store.getters.isUserOnline(currentUser) ? (currentUser === 'Timi' ? '#FF4081' : '#00E5FF') : '#808895'"
            dot
            offset-x="10"
            offset-y="10"
          >
            <v-avatar size="40" class="nav-avatar">
              <v-img :src="$store.getters.avatarForUser(currentUser).src" :alt="`${currentUser} avatar`"></v-img>
            </v-avatar>
          </v-badge>
          </v-btn>
        </template>
        <v-list dark dense class="profile-dropdown-list py-2">
          <v-list-item>
            <v-list-item-content>
              <v-list-item-title class="font-weight-bold">
                {{ currentUser }}
                <v-icon x-small :color="currentUser === 'Timi' ? '#E040FB' : '#00E5FF'" class="ml-1">
                  {{ currentUser === 'Timi' ? timiIcon : ejayIcon }}
                </v-icon>
              </v-list-item-title>
              <v-list-item-subtitle class="caption grey--text">{{ $store.getters.isUserOnline(currentUser) ? 'Online' : 'Offline' }}</v-list-item-subtitle>
            </v-list-item-content>
          </v-list-item>
          <v-divider class="my-1"></v-divider>
          <v-list-item v-for="person in ['Timi', 'Ejay']" :key="person">
            <v-list-item-avatar size="28"><v-img :src="$store.getters.avatarForUser(person).src" /></v-list-item-avatar>
            <v-list-item-title>{{ person }} · {{ $store.getters.isUserOnline(person) ? 'Online' : 'Offline' }}</v-list-item-title>
            <v-icon x-small :color="$store.getters.isUserOnline(person) ? '#00e676' : '#808895'">mdi-circle</v-icon>
          </v-list-item>
          <v-list-item @click="switchUser(currentUser === 'Timi' ? 'Ejay' : 'Timi')">
            <v-list-item-icon class="mr-3">
              <v-icon small color="#00E5FF">mdi-account-switch</v-icon>
            </v-list-item-icon>
            <v-list-item-title class="caption">
              Switch to {{ currentUser === 'Timi' ? 'Ejay' : 'Timi' }}
            </v-list-item-title>
          </v-list-item>
          <v-list-item @click="pairPhone">
            <v-list-item-icon class="mr-3"><v-icon color="cyan">mdi-qrcode</v-icon></v-list-item-icon>
            <v-list-item-title>Pair phone remote</v-list-item-title>
          </v-list-item>
          <v-list-item @click="openIconSelector">
            <v-list-item-icon class="mr-3">
              <v-icon small color="#00E5FF">mdi-palette-swatch-outline</v-icon>
            </v-list-item-icon>
            <v-list-item-title class="caption">Change Avatar</v-list-item-title>
          </v-list-item>
          <v-list-item @click="openIdentityModal">
            <v-list-item-icon class="mr-3">
              <v-icon small color="#FFD700">mdi-party-popper</v-icon>
            </v-list-item-icon>
            <v-list-item-title class="caption">Who is Watching?</v-list-item-title>
          </v-list-item>
          <v-list-item to="/our-view">
            <v-list-item-icon class="mr-3">
              <v-icon small color="#FF4081">mdi-television-play</v-icon>
            </v-list-item-icon>
            <v-list-item-title class="caption">Watch Together</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>

      <!-- Global Navbar Snackbar -->
      <v-snackbar v-model="snackbar" timeout="2500" top color="rgba(10, 14, 24, 0.95)">
        <div class="d-flex align-center">
          <v-icon small color="#00E5FF" class="mr-2">mdi-check-circle</v-icon>
          <span class="white--text font-weight-medium text-caption">{{ snackbarText }}</span>
        </div>
      </v-snackbar>
    </v-app-bar>
  </nav>
</template>

<script>
export default {
  name: "NavBar",
  data() {
    return {
      mobileSearchOpen: false,
      searchQuery: String(this.$route.query.q || ""),
      mobileLinks: [
        { to: '/', label: 'Home', icon: 'mdi-home-outline' },
        { to: '/movies', label: 'Movies', icon: 'mdi-movie-outline' },
        { to: '/shows', label: 'TV Shows', icon: 'mdi-television' },
        { to: '/search', label: 'Search', icon: 'mdi-magnify' },
        { to: '/my-view', label: 'My View', icon: 'mdi-view-grid-outline' },
        { to: '/our-view', label: 'Our View', icon: 'mdi-account-group' },
        { to: '/our-view?tab=games', label: 'Games', icon: 'mdi-gamepad-variant' },
        { to: '/dstv', label: 'DStv', icon: 'mdi-television-play' },
      ],
      currentUser: localStorage.getItem("our_view_user") || "Timi",
      timiIcon: localStorage.getItem("timi_user_icon") || "mdi-crown",
      ejayIcon: localStorage.getItem("ejay_user_icon") || "mdi-lightning-bolt",
      snackbar: false,
      snackbarText: "",
    };
  },
  computed: {
    isViewsActive() {
      return this.isActive("/my-view") || this.isActive("/our-view");
    },
    activeViewLabel() {
      if (this.isActive("/our-view")) return "Our View";
      return "My View";
    },
  },
  watch: {
    "$route.fullPath"() {
      if (this.mobileSearchOpen) this.closeMobileSearch();
    },
    "$route.query.q"(newVal) {
      this.searchQuery = String(newVal || "");
    },
  },
  mounted() {
    window.addEventListener("user-identity-changed", this.syncIdentity);
    window.addEventListener("storage", this.handleStorage);
    window.addEventListener("user-icons-updated", this.syncUserIcons);
  },
  beforeDestroy() {
    window.removeEventListener("user-identity-changed", this.syncIdentity);
    window.removeEventListener("storage", this.handleStorage);
    window.removeEventListener("user-icons-updated", this.syncUserIcons);
  },
  methods: {
    isActive(path) {
      if (path === "/") {
        return this.$route.path === "/";
      }

      return this.$route.path.startsWith(path);
    },
    openMobileSearch() {
      this.mobileSearchOpen = true;
      // Focus in the tap handler so mobile browsers can show their keyboard.
      this.$refs.mobileForm.hidden = false;
      this.$refs.mobileInput.focus();
      this.$refs.mobileInput.select();
    },
    closeMobileSearch() {
      this.mobileSearchOpen = false;
      this.$refs.mobileForm.hidden = true;
      this.$refs.searchToggle.focus();
    },
    triggerSearch() {
      const q = this.searchQuery ? this.searchQuery.trim() : "";
      if (q && this.mobileSearchOpen) this.closeMobileSearch();
      if (!q) {
        return;
      }
      this.$router.push({
        path: "/search",
        query: { q },
      }).catch(() => {});
    },
    pairPhone() { window.dispatchEvent(new CustomEvent('pair-phone')); },
    switchUser(user) {
      this.currentUser = user;
      localStorage.setItem("our_view_user", user);
      window.dispatchEvent(new CustomEvent("user-identity-changed", { detail: user }));
      this.showToast(`Switched profile to ${user}`);
    },
    openIdentityModal() {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("open-identity-selector"));
      }
    },
    openIconSelector() {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("open-icon-selector", { detail: this.currentUser }));
      }
    },
    syncUserIcons(e) {
      if (e && e.detail) {
        this.timiIcon = e.detail.timiIcon || this.timiIcon;
        this.ejayIcon = e.detail.ejayIcon || this.ejayIcon;
      }
    },
    syncIdentity(e) {
      if (e && e.detail) {
        this.currentUser = e.detail;
      } else {
        this.currentUser = localStorage.getItem("our_view_user") || "Timi";
      }
    },
    handleStorage(e) {
      if (e.key === "our_view_user" && e.newValue) {
        this.currentUser = e.newValue;
      }
    },
    copyInviteLink() {
      let url = `${window.location.origin}/our-view?room=date-night`;
      try {
        const saved = localStorage.getItem("our-view-active-media-date-night");
        if (saved) {
          const media = JSON.parse(saved);
          if (media && media.mediaType && media.mediaId) {
            url += `&mediaType=${encodeURIComponent(media.mediaType)}&id=${encodeURIComponent(media.mediaId)}&title=${encodeURIComponent(media.title || "")}`;
            if (media.season) url += `&season=${encodeURIComponent(media.season)}`;
            if (media.episode) url += `&episode=${encodeURIComponent(media.episode)}`;
          }
        }
      } catch (e) {
        // ignore parse error
      }
      if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(() => {
          this.showToast("Date Night invite link copied! 🥂");
        });
      }
    },
    showToast(msg) {
      this.snackbarText = msg;
      this.snackbar = true;
    },
  },
};
</script>

<style>
.glass-nav {
  margin: 12px;
  width: calc(100% - 24px) !important;
  border-radius: 22px !important;
  background: rgba(10, 14, 24, 0.7) !important;
  border: 1px solid rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 18px 45px rgba(0, 0, 0, 0.32);
}

.search-bar {
  max-width: 200px;
  transition: max-width 0.3s ease;
}

.search-bar .v-input__control {
  min-height: 36px !important;
  border-radius: 20px !important;
}

.search-bar.v-text-field--solo-inverted.v-input--is-focused {
  max-width: 280px;
}

.brand-btn {
  letter-spacing: 0.02em;
  font-weight: 700;
  text-transform: none !important;
  font-size: 1.05rem !important;
}

.nav-link {
  border-radius: 999px;
  color: rgba(255, 255, 255, 0.72) !important;
  transition: all 0.25s ease;
}

.nav-link:hover {
  color: #ffffff !important;
  background: rgba(255, 255, 255, 0.08);
}

.nav-link--active {
  color: #ffffff !important;
  background: linear-gradient(135deg, rgba(229, 9, 20, 0.9), rgba(255, 82, 82, 0.65));
  box-shadow: 0 10px 22px rgba(229, 9, 20, 0.28);
}

.our-view-nav-link.nav-link--active {
  background: linear-gradient(135deg, rgba(233, 30, 99, 0.9), rgba(255, 64, 129, 0.75)) !important;
  box-shadow: 0 10px 22px rgba(233, 30, 99, 0.35) !important;
}

.views-dropdown-list,
.profile-dropdown-list {
  background: rgba(10, 14, 25, 0.95) !important;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 14px;
  backdrop-filter: blur(16px);
}

.navbar-user-toggle {
  background: rgba(255, 255, 255, 0.08) !important;
  border-radius: 999px !important;
  padding: 2px;
}

.navbar-user-toggle .v-btn--active {
  background: rgba(255, 64, 129, 0.35) !important;
  color: #fff !important;
}

.nav-avatar {
  border: 2px solid rgba(255, 255, 255, 0.15);
  transition: transform 0.2s ease;
}

.nav-avatar:hover {
  transform: scale(1.05);
}

.cursor-pointer {
  cursor: pointer;
}

.mobile-navigation-toggle { display: none !important; }
.mobile-navigation-menu { min-width: 220px; }
@media (max-width: 1100px) {
  .mobile-navigation-toggle { display: inline-flex !important; }
  .glass-nav .nav-links { display: none !important; }
}
@media (max-width: 600px) {
  .glass-nav .search-bar { display: none !important; }
  .glass-nav .mobile-search-toggle {
    display: grid; place-items: center; flex: 0 0 44px; height: 44px;
    border-radius: 50%; color: #fff;
  }
  .glass-nav #mobile-search:not([hidden]) {
    position: absolute; inset: 0; z-index: 2; display: flex; align-items: center;
    background: #0c1220; border-radius: 22px; padding-left: 12px;
  }
  #mobile-search input { flex: 1; min-width: 0; color: white; font-size: 16px; padding: 9px; }
  #mobile-search input::placeholder { color: #adb8ca; }
  #mobile-search button { min-width: 44px; height: 44px; font-size: 26px; }
  #mobile-search button[type=submit] { color: #5deaff; font-size: 14px; font-weight: 600; }
  #mobile-search button:disabled { opacity: .5; }
  .glass-nav .v-toolbar__content { padding: 0 8px !important; }
  .glass-nav.px-4 { padding: 0 !important; }
  .glass-nav .brand-btn { padding: 0 8px; margin-left: 0 !important; font-size: .95rem !important; }
}
@media (min-width: 601px) {
  .mobile-search-toggle, #mobile-search { display: none; }
}
@media (max-width: 360px) {
  .glass-nav .brand-btn .v-icon { display: none; }
  .glass-nav .brand-btn.v-btn { padding: 0 3px; font-size: .85rem !important; }
}
@media (max-width: 760px) {
  .glass-nav {
    margin: 8px;
    width: calc(100% - 16px) !important;
  }

  .nav-links {
    overflow-x: auto;
    max-width: 55vw;
    scrollbar-width: none;
    -ms-overflow-style: none;
  }

  .nav-links::-webkit-scrollbar {
    display: none !important;
    width: 0 !important;
    height: 0 !important;
  }
}
</style>
