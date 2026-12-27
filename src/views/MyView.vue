<template>
  <div class="my-view-page mx-3">
    <ContinueWatchingSection show-clear />

    <div v-if="myViewItems.length || showEmptyState" class="hero-copy mt-6">
      <p class="eyebrow mb-1">Watchlist</p>
      <h2 class="page-title mb-2">My View</h2>
    </div>

    <div v-if="myViewItems.length || showEmptyState" class="saved-section mt-4">
      <div v-if="showEmptyState" class="empty-state-shell">
        <div class="empty-state">
          <v-icon size="56" color="rgba(255, 255, 255, 0.35)">
            mdi-view-grid-plus-outline
          </v-icon>
          <h3 class="empty-title mt-4 mb-2">Your Library is empty</h3>
          <p class="empty-copy mb-5">Browse content to start watching or add items to your watchlist.</p>
          <v-btn color="error" depressed class="text-none" to="/">
            Browse Content
          </v-btn>
        </div>
      </div>

      <div v-else class="saved-grid mt-4">
        <div
          v-for="item in myViewItems"
          :key="item.id"
          class="saved-grid-item"
        >
          <v-card class="saved-card" flat>
            <router-link :to="detailRoute(item)" class="saved-link">
              <div class="saved-poster-frame">
                <v-img :src="posterPath(item)" class="saved-poster">
                  <div class="saved-overlay">
                    <span class="saved-type">
                      {{ item.mediaType === "tv" ? "Series" : "Movie" }}
                    </span>
                  </div>
                </v-img>
                <span v-if="isWatched(item)" class="watched-badge" title="Already Watched">
                  <v-icon x-small color="#00E5FF">mdi-check-circle</v-icon>
                  <span class="watched-text ml-1">Watched</span>
                </span>
                <v-btn
                  icon
                  small
                  class="saved-remove-btn"
                  @click.prevent.stop="removeItem(item.id)"
                  title="Remove from Watchlist"
                >
                  <v-icon small color="white">mdi-close</v-icon>
                </v-btn>
              </div>
            </router-link>

            <div class="saved-content">
              <div class="saved-content-row">
                <div class="saved-name-wrap">
                  <div class="saved-name">{{ item.title }}</div>
                </div>
                <div class="saved-rating">
                  <span class="imdb-badge">IMDb</span>
                  <span class="rating-value">{{
                    item.voteAverage ? item.voteAverage.toFixed(1) : "N/A"
                  }}</span>
                </div>
              </div>
            </div>
          </v-card>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import ContinueWatchingSection from "@/components/ContinueWatchingSection.vue";

export default {
  name: "MyView",
  components: {
    ContinueWatchingSection,
  },
  computed: {
    myViewItems() {
      return this.$store.getters.myViewItems;
    },
    continueWatchingItems() {
      return this.$store.getters.continueWatchingItems;
    },
    hasContinueWatching() {
      return this.continueWatchingItems && this.continueWatchingItems.length > 0;
    },
    showEmptyState() {
      return !this.myViewItems.length && !this.hasContinueWatching;
    },
  },
  methods: {
    detailRoute(item) {
      return item.mediaType === "tv"
        ? `/show/${item.mediaId}`
        : `/movie/${item.mediaId}`;
    },
    posterPath(item) {
      return item.posterPath
        ? `https://image.tmdb.org/t/p/w500/${item.posterPath}`
        : "";
    },
    removeItem(itemId) {
      this.$store.dispatch("removeFromMyView", itemId);
    },
    isWatched(item) {
      return this.$store.getters.isMediaWatched(item.mediaType, item.mediaId);
    },
  },
};
</script>

<style scoped>
.my-view-page {
  padding-top: 12px;
  padding-bottom: 110px;
  min-height: calc(100vh - 200px);
}

.hero-copy {
  color: #ffffff;
}

.eyebrow {
  color: rgba(255, 255, 255, 0.58);
  font-size: 0.8rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.page-title {
  font-size: 2rem;
  line-height: 1.1;
}

.empty-state-shell {
  padding: 28px 0 12px;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 260px;
  text-align: center;
}

.empty-title {
  color: #ffffff;
  font-size: 1.45rem;
}

.empty-copy {
  color: rgba(255, 255, 255, 0.64);
}

.saved-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 155px));
  gap: 16px;
}

@media (max-width: 600px) {
  .saved-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }
}

.saved-grid-item {
  min-width:0;
  display: flex;
}

.saved-card {
  overflow: hidden;
  width: 100%;
  display: flex;
  flex-direction: column;
  border-radius: 12px !important;
  background: linear-gradient(
    180deg,
    rgba(18, 21, 33, 0.92),
    rgba(10, 12, 20, 0.96)
  ) !important;
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.35);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.saved-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 16px 32px rgba(0, 0, 0, 0.5);
  border-color: rgba(255, 255, 255, 0.16);
}

.saved-link {
  display: block;
  text-decoration: none;
}

.saved-poster-frame {
  position: relative;
  overflow: hidden;
}

.saved-poster {
  aspect-ratio: 2 / 3;
}

.saved-remove-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 6;
  background: rgba(7, 10, 16, 0.65);
  backdrop-filter: blur(10px);
}

.saved-overlay {
  display: flex;
  align-items: flex-end;
  width: 100%;
  height: 100%;
  padding: 12px;
  background: linear-gradient(
    180deg,
    rgba(8, 10, 18, 0.05),
    rgba(8, 10, 18, 0.82)
  );
}

.saved-type {
  display: inline-flex;
  padding: 5px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  backdrop-filter: blur(4px);
}

.saved-content {
  padding: 8px;
}

.saved-content-row {
  display: flex;
  flex-direction:column;
  align-items: flex-start;
  justify-content: space-between;
  gap: 5px;
}

.saved-name-wrap {
  flex: 1;
  min-width: 0;
}

.saved-name {
  overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; height:2.56em;
  color: rgba(255, 255, 255, 0.94);
  font-size: 0.93rem;
  font-weight: 600;
  line-height: 1.28;
  word-break: break-word;
}

.saved-rating {
  display: flex;
  gap:6px;
  align-items: flex-end;
  flex-shrink: 0;
  color: rgba(255, 255, 255, 0.7);
  font-size: 0.8rem;
  text-align: right;
}

.imdb-badge {
  background-color: #f5c518;
  color: #000000;
  border-radius: 4px;
  padding: 2px 6px;
  font-size: 0.72rem;
  font-weight: 700;
}

.rating-value {
  margin-top: 4px;
  color: rgba(255, 255, 255, 0.88);
  font-weight: 600;
}

.watched-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 5;
  background: rgba(8, 12, 22, 0.9);
  border: 1px solid rgba(0, 229, 255, 0.6);
  color: #00E5FF;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.5);
  display: inline-flex;
  align-items: center;
  backdrop-filter: blur(6px);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
</style>
