<template>
  <div v-if="loading" class="d-flex justify-center align-center loading-container">
    <v-progress-circular :size="70" :width="7" color="error" indeterminate></v-progress-circular>
  </div>

  <v-container v-else-if="errorMessage">
    <v-alert outlined type="error" class="mt-6">
      {{ errorMessage }}
    </v-alert>
    <v-btn color="error" class="mt-4" @click="loadPage">Try Again</v-btn>
  </v-container>

  <div class="shows-hub-page mx-3" v-else>
    <ContinueWatchingSection />

    <!-- Filters Control Bar -->
    <div class="d-flex align-center justify-space-between flex-wrap mt-4 mb-6 filter-bar-panel">
      <div class="d-flex align-center flex-wrap gap-3">
        <h2 class="white--text text-h5 font-weight-bold mr-4">TV Shows</h2>
        
        <!-- Genre Filter Dropdown -->
        <v-select
          v-model="selectedGenre"
          :items="genreOptions"
          label="Genre"
          dense
          outlined
          hide-details
          class="genre-filter-select"
          @change="handleGenreChange"
        ></v-select>
      </div>

      <!-- Sort Filter (visible only when a specific genre is chosen) -->
      <v-select
        v-if="selectedGenre !== 'all'"
        v-model="sortBy"
        :items="sortOptions"
        label="Sort By"
        dense
        outlined
        hide-details
        class="sort-filter-select ml-4 mt-2 mt-sm-0"
        @change="fetchGenreShows"
      ></v-select>
    </div>

    <!-- Loading Genre State (With ample spacing below filter controls) -->
    <div v-if="loadingGenre" class="d-flex justify-center align-center py-16 mt-12">
      <v-progress-circular indeterminate color="error" size="50"></v-progress-circular>
    </div>

    <!-- Sectioned View (When selectedGenre is 'all') -->
    <PosterShelves v-else-if="selectedGenre === 'all'" :genres="genres" :rows="[
      {title:'Trending Now', type:'tv', items:trendingShows},
      {title:'Popular Shows', type:'tv', items:popularShows},
      {title:'Top Rated', type:'tv', items:topRatedShows}
    ]" />

    <!-- Grid View (When a specific genre is selected, with top margin spacing) -->
    <div v-else class="mt-6">
      <v-alert v-if="!genreShows.length" outlined type="info" class="mt-6">
        No TV shows found under this category.
      </v-alert>
      <v-container v-else fluid class="pa-0">
        <v-row dense class="compact-catalogue">
          <v-col
            cols="6"
            sm="4"
            md="3"
            lg="2"
            v-for="show in genreShows"
            :key="`genre-${show.id}`"
            class="pa-2"
          >
            <TvCard :show="show" :genres="genres" />
          </v-col>
        </v-row>
      </v-container>
    </div>
  </div>
</template>

<script>
import PosterShelves from './PosterShelves.vue';
import TvCard from "../components/TvCard.vue";
import ContinueWatchingSection from "../components/ContinueWatchingSection.vue";

export default {
  name: "TvShows",
  components: {
    PosterShelves,
    TvCard,
    ContinueWatchingSection,
  },
  data() {
    return {
      trendingShows: [],
      popularShows: [],
      topRatedShows: [],
      genreShows: [],
      genres: [],
      selectedGenre: "all",
      sortBy: "popularity.desc",
      loading: true,
      loadingGenre: false,
      errorMessage: "",

      sortOptions: [
        { text: "Popularity (High to Low)", value: "popularity.desc" },
        { text: "Popularity (Low to High)", value: "popularity.asc" },
        { text: "Rating (High to Low)", value: "vote_average.desc" },
        { text: "Rating (Low to High)", value: "vote_average.asc" },
        { text: "Release Year (Newest)", value: "first_air_date.desc" },
        { text: "Release Year (Oldest)", value: "first_air_date.asc" }
      ]
    };
  },
  computed: {
    genreOptions() {
      const base = [{ text: "All Genres", value: "all" }];
      const parsed = this.genres.map(g => ({
        text: g.name,
        value: g.id
      }));
      return [...base, ...parsed];
    }
  },
  async mounted() {
    await this.loadPage();
  },
  methods: {
    async loadPage() {
      this.loading = true;
      this.errorMessage = "";
      try {
        await Promise.all([
          this.fetchGenres(),
          this.fetchTrending(),
          this.fetchPopular(),
          this.fetchTopRated()
        ]);
      } catch (error) {
        this.errorMessage = "Unable to load TV show database lists right now.";
        console.error("Failed to load page lists:", error);
      } finally {
        this.loading = false;
      }
    },
    async fetchGenres() {
      const response = await this.$http.get("/genre/tv/list");
      this.genres = response.data.genres || [];
    },
    async fetchTrending() {
      const response = await this.$http.get("/trending/tv/week?language=en-US");
      this.trendingShows = response.data.results || [];
    },
    async fetchPopular() {
      const response = await this.$http.get("/tv/popular?language=en-US");
      this.popularShows = response.data.results || [];
    },
    async fetchTopRated() {
      const response = await this.$http.get("/tv/top_rated?language=en-US");
      this.topRatedShows = response.data.results || [];
    },
    async fetchGenreShows() {
      if (this.selectedGenre === "all") return;
      this.loadingGenre = true;
      try {
        const response = await this.$http.get(
          `/discover/tv?with_genres=${this.selectedGenre}&sort_by=${this.sortBy}&language=en-US`
        );
        this.genreShows = (response.data.results || []).filter(item => item.poster_path);
      } catch (error) {
        console.error("Failed to fetch discover TV shows:", error);
        this.genreShows = [];
      } finally {
        this.loadingGenre = false;
      }
    },
    async handleGenreChange() {
      if (this.selectedGenre === "all") {
        this.genreShows = [];
      } else {
        await this.fetchGenreShows();
      }
    }
  }
};
</script>

<style>
.loading-container {
  min-height: 400px;
}

.shows-hub-page {
  padding-top: 12px;
}

.filter-bar-panel {
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  padding-bottom: 16px;
}

.genre-filter-select {
  width: 220px;
}

.sort-filter-select {
  width: 240px;
}

.genre-filter-select >>> .v-input__control,
.sort-filter-select >>> .v-input__control {
  border-radius: 10px !important;
}

.gap-3 {
  gap: 12px;
}

@media (max-width: 600px) {

  .genre-filter-select {
    width: 150px;
  }
  .sort-filter-select {
    width: 160px;
  }
}
</style>
