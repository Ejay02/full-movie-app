<template>
  <div class="home-page px-2 px-sm-4">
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

  <template v-if="!loading && !popularMovies.length && !curatedMovies.length && !popularShows.length">
    <div class="tv-shortcuts">
      <v-btn to="/our-view" color="cyan" class="black--text">Watch together</v-btn>
      <v-btn to="/our-view?tab=queue" outlined>Our queue</v-btn>
      <v-btn to="/our-view?tab=games" outlined>Games</v-btn>
    </div>
    <date-night-resume />
    <ContinueWatchingSection />
  </template>
  <v-container v-if="errorMessage">
    <v-alert outlined type="error" class="mt-6">
      {{ errorMessage }}
    </v-alert>
    <v-btn color="error" class="mt-4" @click="loadHomePage">Try Again</v-btn>
  </v-container>

  <template v-if="!loading && (popularMovies.length || curatedMovies.length || popularShows.length)">

    <PosterShelves :genres="genres" :rows="[
      {title:'Curated for You', type:'movie', items:curatedMovies},
      {title:'Popular Movies', type:'movie', items:popularMovies},
      {title:'Popular Series', type:'tv', items:popularShows}
    ]">
    <div class="tv-shortcuts">
      <v-btn to="/our-view" color="cyan" class="black--text">Watch together</v-btn>
      <v-btn to="/our-view?tab=queue" outlined>Our queue</v-btn>
      <v-btn to="/our-view?tab=games" outlined>Games</v-btn>
    </div>
    <date-night-resume />
    <ContinueWatchingSection />
    </PosterShelves>
    <upcoming-movies />
  </template>

  </div>
</template>
<script>
import PosterShelves from '@/components/PosterShelves.vue';
import UpcomingMovies from "@/components/UpcomingMovies.vue";
import ContinueWatchingSection from "@/components/ContinueWatchingSection.vue";
import DateNightResume from "@/components/DateNightResume.vue";

export default {
  components: {
    PosterShelves,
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
}
.tv-shortcuts { display: none; }
@media (min-width: 700px) {
  .using-remote .tv-shortcuts, .tv-mode .tv-shortcuts { display:flex; flex-wrap:wrap; gap:16px; margin:12px 0 24px; }
}
</style>
