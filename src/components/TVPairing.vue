<template>
  <v-dialog v-model="visible" max-width="420" @input="dismiss">
    <v-card dark class="pa-4 text-center">
      <h2>Phone remote</h2>
      <p v-if="failed">Pairing unavailable. Check the connection.</p>
      <template v-else-if="qr">
        <img :src="qr" alt="Scan to control this screen" style="width:210px;max-width:100%;max-height:49vh;object-fit:contain" />
        <p>{{ online ? 'Scan with your phone camera. Keep this code private.' : 'Connecting…' }}</p>
      </template>
      <p v-else>Preparing your remote…</p>
      <v-btn text @click="stop">Disconnect</v-btn>
      <v-btn color="cyan" class="black--text" @click="visible=false">Done</v-btn>
    </v-card>
  </v-dialog>
</template>
<script>
import { newSecret, pair } from '@/services/phoneRemote';
import { navigate, resumeFocusedCard } from '@/services/tvNavigation';
export default {
  data: () => ({ visible:false, qr:'', failed:false, online:false }),
  mounted() { window.addEventListener('pair-phone', this.open); },
  beforeDestroy() { window.removeEventListener('pair-phone', this.open); this.stop(); },
  methods: {
    dismiss() { this.visible = false; },
    stop() {
      this.visible = false;
      this.qr = '';
      this.online = false;
      clearTimeout(this.expiry);
      this.channel?.close();
      this.channel = null;
    },
    async open() {
      this.visible = true;
      if (this.channel && !this.failed) return;
      this.stop();
      this.visible = true;
      this.failed = false;
      try {
        const secret = newSecret();
        const QR = await import('qrcode');
        this.qr = await QR.toDataURL(location.origin + '/remote#' + secret, {width:420, margin:4});
        this.channel = await pair(secret,this.receive, online => {this.online = online;}, () => {this.failed = true;});
        this.expiry = setTimeout(this.stop, 4*60*60*1000);
      } catch (_) { this.failed = true; }
    },
    receive(action,value) {
      if (action === 'disconnect') return this.stop();
      if (this.visible) this.visible = false;
      if (['play','toggle'].includes(action) && resumeFocusedCard()) return;
      if (action === 'home') return this.go('/');
      if (action === 'back') return this.$router.back();
      if (action === 'search') return this.go({path:'/search',query:{q:value}});
      if (action === 'watch' && /^(tv|movie)-[1-9]\d{0,9}$/.test(value)) {
        const [type,id] = value.split('-');
        const saved = this.$store.state.continueWatching.find(item => item.id === value);
        const query = { autoplay:'1' };
        if (type === 'tv' && saved?.season) {
          query.season = String(saved.season);
          query.episode = String(saved.episode || 1);
        }
        return this.go({path:'/watch/'+type+'/'+id,query});
      }
      if (action === 'queue' || action === 'games') return this.go('/our-view?tab='+action);
      if (action.startsWith('Arrow') || action === 'Enter') {
        document.documentElement.classList.add('using-remote');
        this.$nextTick(() => navigate(action));
        return;
      }
      window.dispatchEvent(new CustomEvent('remote-media',{detail:action}));
    },
    go(route) { this.$router.push(route).catch(() => {}); },
  },
};
</script>
