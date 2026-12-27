<template>
  <div id="example" class="upcoming-section">
    <template v-if="upcomingItems.length">
      <h3>Upcoming Movies &amp; Shows</h3>
      <div class="trailer-strip">
        <button v-for="item in upcomingItems" :key="item.media_type + item.id"
          :aria-label="'Watch trailer for ' + (item.title || item.name)" @click="openTrailer(item)">
          <img :src="'https://image.tmdb.org/t/p/w500' + (item.backdrop_path || item.poster_path)" loading="lazy" alt="" />
          <span>▶ {{ item.title || item.name }}</span>
        </button>
      </div>
    </template>

    <!-- Trailer Dialog -->
    <v-dialog v-model="dialog" max-width="800px" persistent>
      <v-card dark class="trailer-card">
        <v-card-title
          class="headline d-flex justify-space-between align-center"
        >
          <span>Trailer</span>
          <v-btn icon @click="closeTrailer">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </v-card-title>
        <v-card-text class="pa-0">
          <div v-if="trailerLoading" class="d-flex justify-center py-10">
            <v-progress-circular
              indeterminate
              color="primary"
            ></v-progress-circular>
          </div>
          <div v-else-if="youtubeKey" class="video-container">
            <iframe
              width="100%"
              height="450"
              :src="`https://www.youtube.com/embed/${youtubeKey}?autoplay=1`"
              frameborder="0"
              allow="autoplay; encrypted-media"
              allowfullscreen
            ></iframe>
          </div>
          <div v-else class="pa-6 text-center subtitle-1">
            No trailer available for this title.
          </div>
        </v-card-text>
      </v-card>
    </v-dialog>
  </div>
</template>

<script>
export default {
  data() {
    return {
      upcomingItems: [],
      dialog: false,
      trailerLoading: false,
      youtubeKey: null,
    };
  },
  mounted() {
    this.fetchUpcomingItems();
  },
  methods: {
    async fetchUpcomingItems() {
      try {
        const [moviesResponse, showsResponse] = await Promise.all([
          this.$http.get("/movie/upcoming"),
          this.$http.get("/tv/on_the_air"),
        ]);

        const movies = (moviesResponse.data?.results || [])
          .slice(1, 4)
          .map((m) => ({ ...m, media_type: "movie" }));
        const shows = (showsResponse.data?.results || [])
          .slice(0, 3)
          .map((s) => ({ ...s, media_type: "tv" }));

        // Interleave them so it's movie, show, movie, show
        const combined = [];
        for (let i = 0; i < Math.max(movies.length, shows.length); i++) {
          if (movies[i]) combined.push(movies[i]);
          if (shows[i]) combined.push(shows[i]);
        }

        this.upcomingItems = combined;
      } catch (error) {
        console.log(error);
      }
    },
    async openTrailer(item) {
      this.dialog = true;
      this.trailerLoading = true;
      this.youtubeKey = null;

      try {
        const response = await this.$http.get(
          `/${item.media_type}/${item.id}/videos`,
        );
        const videos = response.data?.results || [];
        const trailer =
          videos.find((v) => v.type === "Trailer" && v.site === "YouTube") ||
          videos.find((v) => v.site === "YouTube");

        if (trailer) {
          this.youtubeKey = trailer.key;
        }
      } catch (error) {
        console.error("Failed to fetch trailer", error);
      } finally {
        this.trailerLoading = false;
      }
    },
    closeTrailer() {
      this.dialog = false;
      this.youtubeKey = null; // reset iframe to stop video
    },
  },
};
</script>

<style scoped>
.upcoming-section { margin:16px 0; }
.trailer-strip { display:flex; gap:10px; overflow-x:auto; padding:8px 2px; }
.trailer-strip button { position:relative; flex:none; width:clamp(144px,16vw,230px); aspect-ratio:16/9; overflow:hidden; border-radius:9px; }
.trailer-strip img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
.trailer-strip span { position:absolute; bottom:0; left:0; width:100%; padding:22px 8px 7px; text-align:left; font-size:13px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; background:linear-gradient(transparent,#04070d); }
.trailer-card {
  border-radius: 24px !important;
  overflow: hidden;
  background: linear-gradient(
    180deg,
    rgba(15, 19, 30, 0.98),
    rgba(8, 10, 16, 0.98)
  ) !important;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.video-container {
  background: #05070d;
}

</style>
