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
        class="clear-btn"
        @click="clearItems"
      >
        Clear All
      </v-btn>
    </div>

    <v-slide-group class="continue-slider pa-0" show-arrows="desktop">
      <v-slide-item v-for="item in items" :key="item.id">
        <v-card class="continue-card my-2" flat>
          <router-link :to="resumeRoute(item)" class="poster-link" :aria-label="`${actionLabel(item)} ${item.title}`">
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
          </router-link>

          <div class="continue-content">
            <div class="content-top">
              <div class="content-titles">
                <div class="continue-title" :title="item.title">{{ item.title }}</div>
              </div>

              <v-btn
                icon
                small
                class="remove-btn"
                :aria-label="`Remove ${item.title} from Continue Watching`"
                @click.stop="removeItem(item.id)"
              >
                <v-icon small color="grey lighten-1">mdi-close</v-icon>
              </v-btn>
            </div>

          </div>
        </v-card>
      </v-slide-item>
    </v-slide-group>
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
  right: 8px;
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

.continue-content {
  padding: 6px;
}

.content-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 4px;
}

.content-titles {
  flex: 1;
  min-width: 0;
}


.continue-title {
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

.remove-btn {
  margin-top: -2px;
  margin-right: -2px;
  flex-shrink: 0;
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
