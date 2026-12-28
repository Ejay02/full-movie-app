<template>
  <div v-if="featured" class="shelves">
    <section class="spotlight" aria-label="Selected title">
      <img v-if="featured.backdrop_path" :key="featured.backdrop_path" alt=""
        :src="'https://image.tmdb.org/t/p/w1280' + featured.backdrop_path" />
      <div class="spotlight-copy">
        <h2>{{ featured.title || featured.name }}</h2>
        <div class="spotlight-meta">
          {{ featured.title ? 'Movie' : 'Series' }}
          <span v-if="genre">{{ genre }}</span>
          <span v-if="year">{{ year }}</span>
          <strong v-if="featured.vote_average">★ {{ featured.vote_average.toFixed(1) }}</strong>
        </div>
        <p>{{ featured.overview }}</p>
      </div>
    </section>
    <template v-for="(row,index) in populated">
    <section :key="row.title" class="shelf" :aria-label="row.title">
      <h3>{{ row.title }}</h3>
      <div class="shelf-track">
        <div v-for="item in row.items" :key="item.id" class="shelf-item"
          :class="{ 'no-art': !item.poster_path, 'is-wide': activeRow === row && featured === item && item.backdrop_path }"
          @focusin="select(row, item, $event)" @pointerenter="preview(row,item,$event)" @pointerleave="cancelPreview"
          @mouseenter="mousePreview(row,item,$event)" @mouseleave="cancelPreview"
          @transitionend.self="reveal(row,item,$event)">
          <MovieCard v-if="row.type === 'movie'" :movie="item" :genres="genres" compact
            :wide="activeRow === row && featured === item" />
          <TvCard v-else :show="item" :genres="genres" compact
            :wide="activeRow === row && featured === item" />
        </div>
      </div>
      <button class="rail-left" :aria-label="'Previous ' + row.title" @click="scroll($event,-1)">‹</button>
      <button class="rail-right" :aria-label="'More ' + row.title" @click="scroll($event,1)">›</button>
    </section>
    <slot v-if="index === 0" />
    </template>
  </div>
</template>
<script>
import MovieCard from './MovieCard.vue';
import TvCard from './TvCard.vue';
export default {
  components: { MovieCard, TvCard },
  props: { rows: Array, genres: Array },
  data: () => ({ selected: null, rowTitle: '' }),
  computed: {
    populated() { return this.rows.filter(row => row.items.length); },
    activeRow() { return this.populated.find(row => row.title === this.rowTitle) || this.populated[0]; },
    featured() {
      const items = this.activeRow?.items || [];
      return items.find(item => item.id === this.selected) || items[0];
    },
    year() { return (this.featured.release_date || this.featured.first_air_date || '').slice(0,4); },
    genre() { return this.genres.find(g => g.id === this.featured.genre_ids?.[0])?.name; },
  },
  methods: {
    cancelPreview() { clearTimeout(this.delay); },
    mousePreview(row,item,event) {
      if (!window.PointerEvent) this.preview(row,item,event);
    },
    preview(row,item,event) {
      if (event.pointerType === 'touch') return;
      this.cancelPreview();
      const card = event.currentTarget;
      this.delay = setTimeout(() => this.select(row,item,{currentTarget:card},false), 90);
    },
    reveal(row,item,event) {
      if (this.activeRow !== row || this.featured !== item || event.propertyName !== 'width') return;
      const card = event.currentTarget;
      const track = card.parentElement;
      const right = card.offsetLeft + card.offsetWidth + 3;
      if (right > track.scrollLeft + track.clientWidth) track.scrollLeft = right - track.clientWidth;
      else if (card.offsetLeft < track.scrollLeft) track.scrollLeft = card.offsetLeft - 3;
    },
    select(row,item,event,focus = true) {
      clearTimeout(this.delay);
      this.rowTitle = row.title;
      this.selected = item.id;
      const card = event.currentTarget;
      this.$nextTick(() => {
        const track = card.parentElement;
        if (!track) return;
        const left = card.offsetLeft;
        if (left < track.scrollLeft || left + card.offsetWidth > track.scrollLeft + track.clientWidth) {
          track.scrollLeft = Math.max(0, left - track.clientWidth * .15);
        }
        if (focus && document.documentElement.classList.contains('using-remote')) {
          const top = 72 + this.$el.querySelector('.spotlight').offsetHeight;
          const y = track.parentElement.getBoundingClientRect().top;
          if (window.innerHeight < 480 || window.innerWidth < 700) {
            card.scrollIntoView({block:'nearest',inline:'nearest'});
          } else if (y < top || y + track.offsetHeight + 38 > window.innerHeight)
            window.scrollBy(0,y - top - 4);
        }
      });
    },
    scroll(event, direction) {
      const track = event.currentTarget.parentElement.querySelector('.shelf-track');
      track.scrollBy({left: direction * track.clientWidth * .8,behavior:'smooth'});
    },
  },
  beforeDestroy() { clearTimeout(this.delay); },
};
</script>
<style>
.shelves { --poster-height: clamp(144px, min(17vw, 28vh), 250px); --shelf-gap: clamp(7px, .8vw, 14px); }
.spotlight { position:relative; isolation:isolate; overflow:hidden; display:flex; align-items:center; height:clamp(200px,41vh,580px); background:#090d16; }
.spotlight img, .spotlight::after { position:absolute; inset:0; width:100%; height:100%; z-index:-1; }
.spotlight img { object-fit:cover; animation:spotlight-in .38s ease-out; object-position:50% 35%; }
.spotlight::after { content:''; background:linear-gradient(90deg,rgba(5,7,13,.94),rgba(5,7,13,.68) 33%,transparent 78%), linear-gradient(0deg,#090d16,transparent 36%); }
@keyframes spotlight-in { from { opacity:.25; transform:scale(1.025); } }
.home-page .spotlight { margin-inline:-16px; }
@media (max-width:599px) { .home-page .spotlight { margin-inline:-8px; } }
.spotlight-copy { width:49%; padding:0 2.2vw; }
.spotlight-copy h2, .spotlight-copy p { display:-webkit-box; -webkit-box-orient:vertical; overflow:hidden; -webkit-line-clamp:2; }
.spotlight-copy h2 { font-size:clamp(22px, min(3vw,5vh), 54px); line-height:1.08; }
.spotlight-meta { display:flex; flex-wrap:wrap; gap:0 12px; margin:8px 0; font-size:clamp(12px,1vw,18px); color:#c4cad6; }
.spotlight-meta strong { color:#ffe095; }
.shelves .spotlight-copy p { font-size:clamp(13px,1.1vw,20px); line-height:1.4; -webkit-line-clamp:3; margin:0; color:#e4e8ef; }
.shelf { position:relative; margin:16px 0 0; }
.shelf h3 { font:600 clamp(16px,1.3vw,24px)/1.25 var(--font-sans); margin-bottom:6px; }
.shelf-track { position:relative; display:flex; overflow-x:auto; scrollbar-width:none; gap:var(--shelf-gap); padding:3px; overflow-anchor:none; }
.shelf-track::-webkit-scrollbar { display:none; }
.shelf-item { transition:width .32s cubic-bezier(.22,.75,.25,1); flex:0 0 auto; width:calc(var(--poster-height) * 2 / 3); height:var(--poster-height); }
.shelf-item.is-wide { width:calc(var(--poster-height) * 16 / 9); }
.shelf .media-card { transform:none; border:none; border-radius:9px !important; }
.shelf .media-card::before,.shelf .media-card::after,.shelf .content-area,.shelf .watched-text { display:none; }
.shelf .poster-link,.shelf .poster-frame,.shelf .poster-image { display:block; height:100%; border-radius:inherit; }
.using-remote .app-shell .shelf .poster-link:focus { outline:none !important; }
.shelf-item.is-wide .media-card, .shelf .shelf-item:focus-within .media-card { outline:3px solid white; outline-offset:0; }
.shelf .media-card .card-title { position:absolute; inset:auto 0 0; min-height:0; padding:6px !important; justify-content:flex-end; pointer-events:none; }
.shelf .title-text { display:none; }
.shelf .is-wide .card-title,.shelf .no-art .card-title { background:linear-gradient(transparent,#04070bea); padding-top:28px !important; align-items:center; flex-wrap:nowrap; }
.shelf .is-wide .title-text,.shelf .no-art .title-text { display:-webkit-box; font-size:clamp(14px,1.25vw,22px); font-weight:700; padding-left:4px; }
.shelf .watchlist-btn { pointer-events:auto; width:32px !important; height:32px !important; background:#050915bf; }
.shelf > button { position:absolute; bottom:calc(var(--poster-height) / 2 - 21px); width:32px; height:42px; border-radius:8px; font-size:30px; background:#060914da; opacity:0; }
.rail-left { left:4px; } .rail-right { right:4px; }
.shelf:hover > button,.shelf > button:focus { opacity:1; }
.tv-mode .shelf > button:not(:focus) { display:none; }
@media (hover:none) { .shelf > button { display:none; } }
@media (hover:hover) {
  .shelf-item:not(:hover):not(:focus-within):not(.is-wide) .watchlist-btn { opacity:0; }
}
@media (min-width:700px) and (min-height:480px) {
  .using-remote .spotlight,.tv-mode .spotlight { position:sticky; top:72px; z-index:2; box-shadow:0 -14px 0 #090d16; }
}
@media (max-width:699px) {
  .shelves { --poster-height:clamp(134px,38vw,168px); }
  .shelf-item.is-wide { width:calc(var(--poster-height) * 2 / 3); }
  .shelf-item.is-wide:not(.no-art) .title-text { display:none; }
  .shelf .is-wide:not(.no-art) .card-title { background:none; }
  .spotlight { height:168px; }
  .spotlight-copy { width:70%; padding:12px; }
  .spotlight-copy h2 { font-size:20px; }
  .spotlight-meta { gap:0 7px; }
  .shelves .spotlight-copy p { -webkit-line-clamp:2; }
  .spotlight::after { background:linear-gradient(90deg,#090d16 0%,#090d16bf 55%,transparent); }
}
@media (max-height:560px) and (min-width:700px) {
  .shelves { --poster-height:clamp(108px,26vh,144px); }
  .spotlight { height:34vh; }
  .shelves .spotlight-copy p { -webkit-line-clamp:2; }
  .spotlight-meta { margin:4px 0; }
}
@media (prefers-reduced-motion: reduce) {
  .shelf-item { transition:none; }
  .spotlight img { animation:none; }
}
</style>
