<template>
  <main class="phone-pad">
    <h1>TV remote</h1>
    <div role="status" :class="online ? 'cyan--text' : 'amber--text'">{{ message || (online ? 'Connected' : 'Scan a fresh code from the TV profile menu') }}</div>
    <fieldset :disabled="!online">
      <form @submit.prevent="send('search',query)">
        <input v-model.trim="query" placeholder="Search on TV" aria-label="Search on TV" maxlength="120" />
        <button :disabled="!query">Search</button>
      </form>
      <div class="pad">
        <button v-for="[action,label] in buttons" :key="action" @click="send(action)">{{ label }}</button>
      </div>
      <button @click="send('nextServer')">Next server</button>
      <details>
        <summary>Our queue · play on TV</summary>
        <button v-for="item in $store.getters.ourViewItems" :key="item.id" @click="send('watch',item.mediaType+'-'+item.mediaId)">{{ item.title }}</button>
        <p v-if="!$store.getters.ourViewItems.length">Your queue is empty.</p>
      </details>
      <form @submit.prevent="chat">
        <input v-model.trim="text" placeholder="Date-night chat" aria-label="Date-night chat" maxlength="500" />
        <button :disabled="!text">Send</button>
      </form>
      <button @click="send('disconnect')">Disconnect TV</button>
    </fieldset>
    <router-link to="/our-view?tab=games" target="_blank">Play games on phone ↗</router-link>
    <router-link to="/">Exit remote</router-link>
  </main>
</template>
<script>
import { pair,validSecret } from '@/services/phoneRemote';
import cloud from '@/services/firebaseSync';
export default {
  data: () => ({ query:'',text:'', online:false,message:'', buttons:[
    ['back','Back'],['ArrowUp','▲'],['home','Home'],['ArrowLeft','◀'],['Enter','OK'],['ArrowRight','▶'],
    ['queue','Queue'],['ArrowDown','▼'],['games','Games'],['rewind','−10s'],['toggle','Play / pause'],['forward','+10s']
  ] }),
  async mounted() {
    const secret = this.$route.hash.slice(1);
    if (!validSecret(secret)) return;
    this.$router.replace('/remote').catch(() => {});
    try {
      this.channel = await pair(secret,null, online => { this.online = online; }, this.fail);
    } catch (_) { this.fail(); }
  },
  beforeDestroy() { this.channel?.close(); },
  methods: {
    fail() { this.message = 'Connection failed. Pair again from the TV.'; },
    async send(action,value='') {
      if (!this.online) return;
      try { await this.channel.send(action,value); } catch (_) { this.fail(); }
    },
    async chat() {
      const sender = localStorage.getItem('our_view_user');
      if (!this.text || !['Timi','Ejay'].includes(sender)) return;
      await cloud.sendChatMessage({sender,text:this.text,timestamp:Date.now(),id:'phone-'+Date.now()});
      this.text = '';
    }
  }
};
</script>
<style scoped>
.phone-pad { width:min(100%,460px); padding:18px; margin:auto; color:white; }
.phone-pad fieldset { border:0; min-width:0; }
.phone-pad button,.phone-pad summary,.phone-pad input { padding:12px 6px; border-radius:12px; background:#202b41; color:white; font-weight:600; text-align:center; }
.phone-pad input { min-width:0; flex:1; }
.phone-pad form,.phone-pad a { display:flex; gap:8px; margin:14px 0; }
.phone-pad a { color:#80e4ff; }
.phone-pad button:active { background:#a5275f; }
.phone-pad fieldset:disabled { opacity:.45; }
.pad { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-bottom:14px; }
.pad button { min-height:56px; }
.pad button:nth-child(5),.pad button:nth-child(11) { background:#00dbe8; color:#061928; }
.phone-pad details button { display:block; margin-top:6px; width:100%; }
</style>
