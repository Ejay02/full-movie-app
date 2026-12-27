<template>
  <v-dialog v-model="showDialog" persistent max-width="640">
    <v-card class="identity-setup" dark>
      <div ref="panel">
        <div class="setup-topline">
          <v-btn v-if="step === 2" text class="text-none" @click="back">← Back</v-btn>
          <span v-else>YOUR SPACE, YOUR PROFILE</span>
          <v-btn v-if="canClose" icon small aria-label="Close profile setup" @click="showDialog = false"><v-icon>mdi-close</v-icon></v-btn>
        </div>
        <template v-if="step === 1">
          <h2>Who’s watching?</h2>
          <p>Choose your name. Your games and shared room stay right where you left them.</p>
          <div class="profile-options">
            <button v-for="person in ['Timi', 'Ejay']" :key="person" type="button" :class="['profile-option', person.toLowerCase()]" @click="chooseUser(person)">
              <img :src="$store.getters.avatarForUser(person).src" alt="" />
              <strong>{{ person }}</strong><span>That’s me →</span>
            </button>
          </div>
        </template>
        <template v-else>
          <h2>Choose an avatar for {{ selectedUser }}</h2>
          <p>Select a face to save and continue.</p>
          <avatar-choices class="setup-avatars" :value="selectedAvatar" @input="finishSetup" />
        </template>
      </div>
    </v-card>
  </v-dialog>
</template>
<script>
import AvatarChoices from './AvatarChoices.vue';
import { avatarById, validProfile } from '@/services/profileAvatars';
export default {
  name: 'IdentityOnboardingDialog',
  components: { AvatarChoices },
  data: () => ({ showDialog: false, step: 1, selectedUser: null, selectedAvatar: null, canClose: false }),
  watch: {
    showDialog(visible) {
      if (visible) this.focusChoice();
    },
    step() { this.focusChoice(); },
  },
  mounted() {
    let complete = false;
    try {
      const user = localStorage.getItem('our_view_user');
      complete = validProfile(user) && (localStorage.getItem('profile-setup-v2') === 'complete' ||
        !!avatarById(this.$store.state.profileAvatars[user]?.id));
    } catch (_) { /* Ask for a session profile. */ }
    this.canClose = complete;
    this.showDialog = !complete;
    window.addEventListener('open-identity-selector', this.open);
    window.addEventListener('keydown', this.onRemoteKey, true);
  },
  beforeDestroy() {
    window.removeEventListener('open-identity-selector', this.open);
    window.removeEventListener('keydown', this.onRemoteKey, true);
  },
  methods: {
    open() { this.step = 1; this.selectedUser = null; this.selectedAvatar = null; this.showDialog = true; },
    focusChoice() {
      // Vuetify mounts the detached dialog lazily.
      this.$nextTick(() => requestAnimationFrame(() => {
        if (!this.showDialog || !this.$refs.panel) return;
        const panel = this.$refs.panel;
        const selected = this.step === 2 ? '.avatar-choice.chosen' : '.profile-option.' + (this.selectedUser || 'Timi').toLowerCase();
        (panel.querySelector(selected) || panel.querySelector('.avatar-choice'))?.focus();
      }));
    },
    back() {
      if (this.step === 2) this.step = 1;
      else if (this.canClose) this.showDialog = false;
    },
    onRemoteKey(event) {
      if (!this.showDialog || !this.$refs.panel || event.altKey || event.ctrlKey || event.metaKey) return;
      const codes = { 13: 'Enter', 23: 'Enter', 66: 'Enter', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown', 10009: 'Back', 461: 'Back' };
      const key = codes[event.keyCode] || event.key;
      const activate = ['Enter', 'Select', 'OK', 'Accept'].includes(key);
      const goBack = ['Back', 'Escape', 'Backspace', 'BrowserBack', 'GoBack'].includes(key);
      if (!activate && !goBack && !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) return;
      if (goBack && this.step === 1 && !this.canClose) return;
      event.preventDefault();
      event.stopPropagation();
      if (goBack) return !event.repeat && this.back();
      const buttons = Array.from(this.$refs.panel.querySelectorAll('button'));
      const index = buttons.indexOf(document.activeElement);
      if (index < 0) return this.focusChoice();
      const current = buttons[index];
      if (activate) {
        if (!event.repeat) current.click();
        return;
      }
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        buttons[index + (key === 'ArrowRight' ? 1 : -1)]?.focus();
        return;
      }
      // Follow rendered rows so both the TV strip and phone grid work.
      const origin = current.getBoundingClientRect();
      const direction = key === 'ArrowDown' ? 1 : -1;
      const targets = buttons.map(button => {
        const rect = button.getBoundingClientRect();
        return { button, dy: direction * (rect.top - origin.top), dx: Math.abs(rect.left - origin.left) };
      }).filter(target => target.dy > 8);
      targets.sort((a, b) => a.dy - b.dy || a.dx - b.dx);
      targets[0]?.button.focus();
    },
    chooseUser(user) {
      if (!validProfile(user)) return;
      this.selectedUser = user;
      this.selectedAvatar = this.$store.state.profileAvatars[user]?.id || null;
      this.step = 2;
    },
    finishSetup(avatarId) {
      if (!this.showDialog || !validProfile(this.selectedUser) || !avatarById(avatarId)) return;
      this.$store.dispatch('saveProfileAvatar', { user: this.selectedUser, avatarId });
      try {
        localStorage.setItem('our_view_user', this.selectedUser);
        localStorage.setItem('profile-setup-v2', 'complete');
      } catch (_) { /* Continue this visit even when TV browser storage is disabled. */ }
      window.dispatchEvent(new CustomEvent('user-identity-changed', { detail: this.selectedUser }));
      this.canClose = true;
      this.showDialog = false;
    },
  },
};
</script>
<style scoped>
.identity-setup { background: radial-gradient(ellipse at top right, #203d55, #11192c 65%) !important; border: 1px solid #536782; border-radius: 24px !important; max-height: 90vh; overflow-y: auto; }
.setup-topline { display: flex; justify-content: space-between; align-items: center; min-height: 32px; margin-bottom: 18px; }.setup-topline span { color: #84dcd9; font-size: 10px; letter-spacing: 2px; font-weight: 700; }
.identity-setup h2 { font-size: 27px; line-height: 1.2; font-weight: 800; letter-spacing: -.8px; }.identity-setup p { color: #b2c0d4; line-height: 1.6; font-size: 13px; margin-top: 10px; }
.profile-options { display: flex; gap: 16px; margin: 25px 0; }.profile-option { flex: 1; border: 2px solid #3b4b64; border-radius: 18px; padding: 22px 12px; background: #18233a; color: #fff; }.profile-option img { width: 84px; height: 84px; object-fit: cover; border-radius: 50%; margin-bottom: 12px; }.profile-option strong { display: block; font-size: 22px; }.profile-option span { display: block; color: #a8b9cf; margin-top: 6px; font-size: 12px; }.profile-option.timi:hover { border-color: #f78bbc; }.profile-option.ejay:hover { border-color: #68dedc; }
.identity-setup { padding: 24px; }
.identity-setup .setup-avatars { margin: 16px 0 4px; }
.identity-setup ::v-deep button:focus { outline: 3px solid #ffbf75; outline-offset: 2px; }
@media (min-width: 560px) {
  .identity-setup .setup-avatars { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
}
@media (max-height: 500px), (max-width: 420px) {
  .identity-setup { padding: 14px; }
  .setup-topline { margin-bottom: 6px; }
  .identity-setup h2 { font-size: 21px; }
  .identity-setup p { margin: 6px 0; }
  .profile-options { margin: 12px 0 4px; }
  .profile-option { padding: 10px 4px; }
  .profile-option img { width: 58px; height: 58px; margin-bottom: 4px; }
  .identity-setup ::v-deep .avatar-choice { padding: 8px 2px; }
  .identity-setup ::v-deep .avatar-choice img { width: 52px; height: 52px; }
}
</style>
