<template>
  <div class="home-page px-2 px-sm-4">
    <div class="tv-shortcuts">
      <v-btn to="/our-view" color="cyan" class="black--text">Watch together</v-btn>
      <v-btn to="/our-view?tab=queue" outlined>Our queue</v-btn>
      <v-btn to="/our-view?tab=games" outlined>Games</v-btn>
    </div>
    <date-night-resume />
    <ContinueWatchingSection />
  <div
    v-if="loading"
    class="d-flex justify-center align-center loading-container"
  >
    <v-progress-circular
      :size="70"
      :width="7"
      color="primary"
      indeterminate
    ></v-progress-circular>
  </div>

  <v-container v-if="errorMessage">
    <v-alert outlined type="error" class="mt-6">
      {{ errorMessage }}
    </v-alert>
    <v-btn color="error" class="mt-4" @click="loadHomePage">Try Again</v-btn>
  </v-container>

  <template v-if="!loading && (popularMovies.length || curatedMovies.length || popularShows.length)">

    <!-- Curated with 🖤 for You -->
    <div class="section-header">
      <div>
        <p class="eyebrow cyan--text text--accent-3 mb-1">Handpicked Favorites</p>
        <h2 class="section-title mb-2">Curated for You 🖤</h2>
      </div>
    </div>
    <v-slide-group v-if="curatedMovies && curatedMovies.length" class="content-slider pa-0 mb-6" show-arrows="desktop">
      <v-slide-item v-for="movie in curatedMovies" :key="'curated-' + movie.id">
        <div class="home-carousel-card my-2">
          <MovieCard :movie="movie" :genres="genres" />
        </div>
      </v-slide-item>
    </v-slide-group>

    <!-- Popular Movies -->
    <div class="section-header">
      <div>
        <p class="eyebrow mb-1">Tonight's Picks</p>
        <h2 class="section-title mb-2">Popular Movies</h2>
      </div>
    </div>
    <v-alert v-if="!popularMovies || !popularMovies.length" outlined type="info" class="mt-6">
      No popular movies are available right now.
    </v-alert>
    <v-slide-group v-else class="content-slider pa-0 mb-6" show-arrows="desktop">
      <v-slide-item v-for="movie in popularMovies" :key="movie.id">
        <div class="home-carousel-card my-2">
          <MovieCard :movie="movie" :genres="genres" />
        </div>
      </v-slide-item>
    </v-slide-group>

    <!-- Popular Shows -->
    <div class="section-header">
      <div>
        <p class="eyebrow mb-1">Binge Worthy</p>
        <h2 class="section-title mb-2">Popular Shows</h2>
      </div>
    </div>
    <v-alert v-if="!popularShows || !popularShows.length" outlined type="info" class="mt-6">
      No popular shows are available right now.
    </v-alert>
    <v-slide-group v-else class="content-slider pa-0 mb-6" show-arrows="desktop">
      <v-slide-item v-for="show in popularShows" :key="show.id">
        <div class="home-carousel-card my-2">
          <TvCard :show="show" :genres="genres" />
        </div>
      </v-slide-item>
    </v-slide-group>

    <upcoming-movies />
  </template>

  </div>
</template>
<script>
import MovieCard from "../components/MovieCard.vue";
import TvCard from "../components/TvCard.vue";
import UpcomingMovies from "@/components/UpcomingMovies.vue";
import ContinueWatchingSection from "@/components/ContinueWatchingSection.vue";
import DateNightResume from "@/components/DateNightResume.vue";

export default {
  components: {
    MovieCard,
    TvCard,
    UpcomingMovies,
    ContinueWatchingSection,
    DateNightResume,
  },
  data: function () {
    return {
      curatedMovies: [],
      popularMovies: [],
      popularShows: [],
      genres: [],
      errorMessage: "",
      loading: true,
    };
  },
  async mounted() {
    await this.loadHomePage();
  },
  methods: {
    async loadHomePage() {
      this.loading = true;
      this.errorMessage = "";

      try {
        // Genres must be sequential — fetchTvGenres depends on this.genres being populated first
        const results = await Promise.allSettled([
          this.fetchMovieGenres().then(() => this.fetchTvGenres()),
          this.fetchCuratedMovies(),
          this.fetchPopularMovies(),
          this.fetchPopularShows(),
        ]);
        if (results.some(r => r.status === 'rejected')) this.errorMessage = 'Some titles could not load. Your saved items are still available.';
      } catch (error) {
        this.errorMessage = "Unable to load titles right now.";
        console.log(error);
      } finally {
        this.loading = false;
      }
    },
    async fetchCuratedMovies() {
      try {
        const response = await this.$http.get(
          "/discover/movie?vote_average.gte=7.8&vote_count.gte=1200&sort_by=popularity.desc"
        );
        this.curatedMovies = response.data?.results || [];
      } catch (e) {
        this.curatedMovies = [];
      }
    },
    async fetchPopularMovies() {
      const response = await this.$http.get(
        "/trending/movie/day?language=en-US",
      );
      this.popularMovies = response.data?.results || [];
    },
    async fetchPopularShows() {
      const response = await this.$http.get("/trending/tv/day?language=en-US");
      this.popularShows = response.data?.results || [];
    },
    async fetchMovieGenres() {
      const response = await this.$http.get("/genre/movie/list");
      this.genres = response.data?.genres || [];
    },
    async fetchTvGenres() {
      const response = await this.$http.get("/genre/tv/list");
      const tvGenres = response.data?.genres || [];
      const existingIds = new Set((this.genres || []).map((genre) => genre.id));
      const newGenres = tvGenres.filter((genre) => !existingIds.has(genre.id));
      this.genres = [...(this.genres || []), ...newGenres];
    },
  },
};
</script>
<style>
.loading-container {
  min-height: 400px;
}

.home-page {
  --home-card-width: 166px;
  --home-card-gap: 12px;
  padding-top: 12px;
}

.section-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-top: 18px;
}

.eyebrow {
  color: rgba(255, 255, 255, 0.58);
  font-size: 0.8rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.section-title {
  color: #ffffff;
  font-size: 1.8rem;
  line-height: 1.15;
}

.content-slider {
  position: relative;
}

.home-carousel-card {
  width: var(--home-card-width);
  margin-inline-end: var(--home-card-gap);
}

.home-carousel-card .v-card__title.card-title {
  min-height: 0;
  height: 56px;
  padding: 9px 8px 6px 10px !important;
  flex-wrap: nowrap;
  align-items: flex-start;
}

.home-carousel-card .title-text {
  font-size: 0.85rem;
  line-height: 1.25;
  max-height: 2.5em;
  overflow-wrap: anywhere;
}

.home-carousel-card .watchlist-btn {
  width: 32px;
  height: 32px;
  margin-top: -3px;
}

.home-carousel-card .content-area {
  padding: 0 10px 10px;
}

.home-carousel-card .ratings-row {
  margin-bottom: 5px;
}

.home-carousel-card .genre-area {
  font-size: 0.72rem !important;
  height: 1.4em;
  -webkit-line-clamp: 1;
}

.home-page .v-slide-group__prev,
.home-page .v-slide-group__next {
  flex-basis: 28px;
  min-width: 28px;
}

.gap-3 {
  gap: 12px;
}

@media (max-width: 600px) {
  .section-title {
    font-size: 1.45rem;
  }

  .home-page {
    --home-card-width: 138px;
    --home-card-gap: 10px;
  }
}
.tv-shortcuts { display: none; }
@media (min-width: 700px) {
  .using-remote .tv-shortcuts, .tv-mode .tv-shortcuts { display:flex; flex-wrap:wrap; gap:16px; margin:12px 0 24px; }
  :is(.using-remote,.tv-mode) .home-page { --home-card-width: clamp(182px, 19vw, 288px); --home-card-gap: 18px; }
  :is(.using-remote,.tv-mode) .home-carousel-card .title-text { font-size: clamp(16px,1.4vw,22px); }
  :is(.using-remote,.tv-mode) .home-carousel-card .v-card__title.card-title { height: 74px; }
  :is(.using-remote,.tv-mode) .home-carousel-card:focus-within { box-shadow: inset 0 0 0 3px #ffce71; transform: translateY(-4px); }
  :is(.using-remote,.tv-mode) .home-page .section-title { font-size: clamp(24px,2.3vw,40px); }
}
</style>
