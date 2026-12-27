<template>
  <v-snackbar v-model="visible" top :timeout="invite ? 20000 : 5000" role="status">
    {{ text }}
    <template #action>
      <v-btn v-if="invite" text color="cyan" @click="join">Join</v-btn>
      <v-btn icon aria-label="Dismiss notification" @click="visible=false"><v-icon>mdi-close</v-icon></v-btn>
    </template>
  </v-snackbar>
</template>
<script>
import cloud from '@/services/firebaseSync';
export default {
  data: () => ({ user:null, visible:false, text:'', invite:null }),
  computed: {
    partner() { return this.user === 'Timi' ? 'Ejay' : 'Timi'; },
    online() { return this.$store.getters.isUserOnline(this.partner); }
  },
  watch: {
    online(value) {
      if (value && this.user && !this.invite) {
        this.text = this.partner + ' is online';
        this.visible = true;
      }
    },
    visible(value) { if (!value) this.invite = null; }
  },
  mounted() {
    window.addEventListener('user-identity-changed',this.listen);
    this.listen();
  },
  beforeDestroy() { this.stop?.(); window.removeEventListener('user-identity-changed',this.listen); },
  methods: {
    listen(event) {
      const user = event?.detail || localStorage.getItem('our_view_user');
      if (!['Timi','Ejay'].includes(user) || user === this.user) return;
      this.stop?.();
      this.visible = false;
      this.user = user;
      this.stop = cloud.subscribeInvites(user, invite => {
        if (user !== this.user || invite?.sender !== this.partner ||
            !Number.isFinite(invite.at) || Math.abs(Date.now()-invite.at)>300000 ||
            !/^[a-zA-Z0-9_-]{1,80}$/.test(invite.room) || !['watch','games','queue','dice'].includes(invite.tab)) return;
        const key = 'last-invite:' + user;
        if (Number(localStorage.getItem(key)) >= invite.at) return;
        localStorage.setItem(key,String(invite.at));
        this.invite = invite;
        this.text = this.partner + ' invited you to ' + ({watch:'watch together',games:'play a game',queue:'pick a title',dice:'choose a movie'})[invite.tab];
        this.visible = true;
      });
    },
    join() {
      const { room,tab,game } = this.invite;
      this.visible = false;
      const query = {room,tab};
      if (tab === 'games' && ['whot','chess','wordDuel','scrabble','crossword'].includes(game)) {
        localStorage.setItem('last-game:'+room,game);
        query.game = game;
      }
      this.$router.push({path:'/our-view',query}).catch(() => {});
    }
  }
};
</script>
