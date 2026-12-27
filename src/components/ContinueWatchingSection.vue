<template>
  <section v-if="items.length" class="continue-watching-section">
    <div class="section-header">
      <div>
        <h2 class="section-title mb-2">{{ title }}</h2>
      </div>
      <v-btn
        v-if="showClear"
        text
        color="grey lighten-2"
        class="clear-btn" data-remote-skip
        @click="clearItems"
      >
        Clear All
      </v-btn>
    </div>

    <v-slide-group class="continue-slider pa-0" show-arrows="desktop">
      <v-slide-item v-for="item in items" :key="item.id">
        <v-card class="continue-card my-2" flat>
          <router-link :to="resumeRoute(item)" class="poster-link" :aria-label="`${actionLabel(item)} ${item.title}`">
            <div class="continue-art">
              <v-img :src="posterPath(item)" class="continue-poster">
                <span class="play-caption">▶ {{ actionLabel(item) }}{{ item.episode ? ' · S' + item.season + ' E' + item.episode : '' }}</span>
                <span v-if="item.digitalRelease" class="release-badge">Digital {{ item.digitalRelease }}</span>
              </v-img>
              <v-progress-linear
                v-if="item.progressPercent && !item.digitalRelease"
                :value="item.progressPercent"
                :aria-label="`${item.progressPercent}% watched`"
                color="error"
                background-color="grey darken-3"
                height="3"
                class="poster-progress"
              />
            </div>
            <div class="continue-title" :title="item.title">{{ item.title }}</div>
          </router-link>
          <v-btn icon small class="remove-btn" data-remote-skip
            :aria-label="`Remove ${item.title} from Continue Watching`"
            @click.stop="pendingRemoval = item">
            <v-icon small color="white">mdi-close</v-icon>
          </v-btn>
        </v-card>
      </v-slide-item>
    </v-slide-group>
    <v-dialog :value="!!pendingRemoval" max-width="380" @input="pendingRemoval = null">
      <v-card v-if="pendingRemoval" dark class="pa-4">
        <p>Remove {{ pendingRemoval.title }} from Continue Watching?</p>
        <v-card-actions>
          <v-btn text @click="pendingRemoval = null">Cancel</v-btn>
          <v-spacer />
          <v-btn text color="pink lighten-2" @click="removeItem(pendingRemoval.id)">Remove</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>

<script>
import { upcomingDigitalRelease } from "@/services/digitalRelease";

export default {
  name: "ContinueWatchingSection",
  props: {
    title: {
      type: String,
      default: "Continue Watching",
    },
    showClear: {
      type: Boolean,
      default: false,
    },
  },
  data: () => ({ pendingRemoval: null }),
  computed: {
    items() {
      return this.$store.getters.continueWatchingItems.map(item => ({
        ...item, digitalRelease: upcomingDigitalRelease(item.mediaType, item.mediaId),
      }));
    },
  },
  methods: {
    posterPath(item) {
      if (item.backdropPath) {
        return `https://image.tmdb.org/t/p/w780/${item.backdropPath}`;
      }
      if (item.posterPath) {
        return `https://image.tmdb.org/t/p/w500/${item.posterPath}`;
      }

      return "";
    },
    resumeRoute(item) {
      if (item.digitalRelease) return { path: `/movie/${item.mediaId}` };
      const basePath = `/watch/${item.mediaType}/${item.mediaId}`;
      const query = { autoplay: "1" };
      
      if (item.mediaType === "tv" && item.season) {
        query.season = String(item.season);
        query.episode = String(item.episode || 1);
      }
      
      return {
        path: basePath,
        query,
      };
    },
    removeItem(itemId) {
      this.pendingRemoval = null;
      this.$store.dispatch("removeContinueWatching", itemId);
    },
    clearItems() {
      this.$store.dispatch("clearContinueWatching");
    },
    actionLabel(item) {
      if (item.digitalRelease) return 'Details';
      return item.currentTime > 0 ? 'Resume' : 'Watch';
    },
  },
};
</script>

<style scoped>
.continue-watching-section {
  margin-bottom: 12px;
}

.section-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-top: 10px;
}


.section-title {
  color: #ffffff;
  font-size: 18px;
  line-height: 1.15;
}

.continue-card {
  width: clamp(155px, 16vw, 224px);
  margin-inline-end: 10px;
  overflow: hidden;
  border-radius: 12px !important;
  background: linear-gradient(180deg, rgba(17, 21, 33, 0.92), rgba(10, 12, 20, 0.96)) !important;
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 18px 36px rgba(0, 0, 0, 0.25);
}

.poster-link {
  display: block;
  position: relative;
  text-decoration: none;
}

.continue-poster {
  aspect-ratio: 16 / 9;
}

.poster-progress {
  position: absolute;
  bottom: 0;
}

.release-badge {
  position: absolute;
  top: 8px;
  left: 5px;
  max-width: calc(100% - 44px);
  z-index: 5;
  background: rgba(12, 16, 26, 0.92);
  color: #ffffff;
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.4);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.continue-art { position: relative; }

.continue-title {
  margin: 6px;
  color: rgba(255, 255, 255, 0.94);
  font-size: 0.85rem;
  font-weight: 600;
  line-height: 1.35;
  height: 2.7em;
  max-height: 2.7em;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  word-break: break-word;
}

.continue-card .remove-btn {
  position:absolute;
  top:4px;
  right:4px;
  z-index:6;
  width:32px;
  height:32px;
  background:rgba(5,8,18,.85);
}

.clear-btn {
  letter-spacing: 0.02em;
}

@media (max-width: 600px) {
  .section-title {
    font-size: 16px;
  }

  .continue-card { width: 138px; }
}
.play-caption { position:absolute; left:6px; bottom:7px; font-size:11px; font-weight:600; background:#050812cf; color:white; border-radius:6px; padding:3px 6px; }
.continue-card:focus-within { outline:2px solid white; outline-offset:-2px; }
</style>
