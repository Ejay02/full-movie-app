const controls = 'button,a[href],input,textarea,select,summary,[role="button"],[role="tab"],[role="menuitem"],[tabindex="0"],.v-list-item--link,.cursor-pointer,video,iframe';
const keys = {37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown',13:'Enter',23:'Enter',10009:'Back',461:'Back'};

export function distance(from, to, key) {
  const vertical = key === 'ArrowUp' || key === 'ArrowDown';
  const dx = to.left + to.width / 2 - from.left - from.width / 2;
  const dy = to.top + to.height / 2 - from.top - from.height / 2;
  const forward = (vertical ? dy : dx) * (key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1);
  if (forward < 4) return Infinity;
  const side = Math.abs(vertical ? dx : dy);
  return forward + side * 3 + side * side / forward;
}

export function resumeFocusedCard() {
  if (document.querySelector('.v-dialog__content--active,.menuable__content__active')) return false;
  const link = document.activeElement?.closest('.continue-card')?.querySelector('.poster-link');
  if (!link) return false;
  link.click();
  return true;
}

export function navigate(key) {
  const layers = Array.from(document.querySelectorAll('.v-dialog__content--active,.v-menu__content.menuable__content__active'));
  layers.sort((a,b) => Number(b.style.zIndex) - Number(a.style.zIndex));
  const root = layers[0] || document;
  const active = document.activeElement;
  if (key === 'Enter' && active?.matches('[data-remote-skip]')) return resumeFocusedCard();
  const items = Array.from(root.querySelectorAll(controls)).filter(el =>
    !el.hasAttribute('data-remote-skip') &&
    !el.matches(':disabled,.v-btn--disabled,[aria-disabled="true"],input[type=hidden]') &&
    el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  if (!items.length) return false;
  let target = items[0];
  if (items.includes(active)) {
    if (key === 'Enter') {
      active.click();
      return true;
    }
    const card = active.closest('.continue-card');
    if (card && (key === 'ArrowRight' || key === 'ArrowLeft')) {
      const next = key === 'ArrowRight' ? card.nextElementSibling : card.previousElementSibling;
      next?.querySelector('.poster-link')?.focus();
      return true;
    }
    // Keep horizontal steps on the same shelf, even when its selected tile widens.
    const shelf = active.closest('.shelf-item');
    if (shelf && (key === 'ArrowRight' || key === 'ArrowLeft')) {
      const next = key === 'ArrowRight' ? shelf.nextElementSibling : shelf.previousElementSibling;
      next?.querySelector('.poster-link')?.focus({preventScroll:true});
      return true;
    }
    if (shelf && key === 'ArrowDown' && active.matches('.poster-link')) {
      shelf.querySelector('.watchlist-btn')?.focus({preventScroll:true});
      return true;
    }
    if (shelf && key === 'ArrowUp' && active.matches('.watchlist-btn')) {
      shelf.querySelector('.poster-link')?.focus({preventScroll:true});
      return true;
    }
    let best = Infinity;
    const from = active.getBoundingClientRect();
    for (const el of items) {
      if (el.closest('.shelf') && !el.matches('.poster-link')) continue;
      if (shelf && el.closest('.shelf') === shelf.closest('.shelf')) continue;
      const score = distance(from, el.getBoundingClientRect(), key);
      if (score < best) { best = score; target = el; }
    }
    if (!Number.isFinite(best)) return true;
  }
  if (target.tabIndex < 0) target.tabIndex = -1;
  target.focus({preventScroll:true});
  if (!target.closest('.shelf-item')) target.scrollIntoView({block:'nearest', inline:'nearest'});
  return true;
}

export function onDirection(event) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
      document.querySelector('.v-dialog__content--active .identity-setup')) return;
  const key = keys[event.keyCode] || event.key;
  if (document.querySelector('.theater-control-bar') && !event.target?.closest?.('button,a,input,select,[role="button"]') &&
      ['ArrowLeft','ArrowRight','Enter','OK','Select'].includes(key)) {
    event.preventDefault();
    window.dispatchEvent(new CustomEvent('remote-media', { detail: key === 'ArrowLeft' ? 'rewind' : key === 'ArrowRight' ? 'forward' : 'toggle' }));
    return;
  }
  if (event.target?.matches?.('textarea,select,[contenteditable=true],video')) return;
  if (event.target?.tagName === 'INPUT') {
    if (key === 'Enter' || !key.startsWith('Arrow')) return;
    const input = event.target;
    if (key === 'ArrowRight' && input.selectionEnd !== input.value.length) return;
    if (key === 'ArrowLeft' && input.selectionStart !== 0) return;
  }
  if (['Back','GoBack','BrowserBack'].includes(key)) {
    if (!document.querySelector('.v-dialog__content--active,.menuable__content__active')) return;
    event.preventDefault();
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',keyCode:27,bubbles:true}));
    return;
  }
  const ok = ['Enter','OK','Select','Accept'].includes(key);
  if (!ok && !['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(key)) return;
  if (ok && event.target?.matches?.('button,a[href],summary') && key === 'Enter' && event.keyCode === 13) return;
  if (ok && event.target === document.body && key === 'Enter' && event.keyCode === 13) return;
  document.documentElement.classList.add('using-remote');
  if ((ok && event.repeat) || navigate(ok ? 'Enter' : key)) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}
