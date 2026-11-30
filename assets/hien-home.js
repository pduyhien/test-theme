import '@theme/quick-add';

const favoriteKey = 'hien-favorites';

class HienFavorites extends HTMLElement {
  #listeners;
  #items = new Map();
  #dialog;
  #list;
  #trigger;
  #frame;

  connectedCallback() {
    this.#dialog = this.querySelector('dialog');
    this.#list = this.querySelector('[data-hien-saved]');
    if (!this.#dialog || !this.#list) return;

    this.#listeners = new AbortController();
    const options = { signal: this.#listeners.signal };
    this.#trigger = this.querySelector('.hien-favorites__open');
    this.#trigger.addEventListener('click', () => this.#dialog.showModal(), options);
    this.#dialog.addEventListener('close', () => this.#trigger.focus({ preventScroll: true }), options);
    document.addEventListener('click', this.#onClick, options);
    window.addEventListener('storage', this.#onStorage, options);
    window.addEventListener('scroll', this.#avoidOverlap, { ...options, passive: true });
    window.addEventListener('resize', this.#avoidOverlap, options);
    document.addEventListener('shopify:section:load', () => this.#render(), options);
    this.#read();
    this.#render();
    this.#avoidOverlap();
  }

  disconnectedCallback() {
    this.#listeners?.abort();
    cancelAnimationFrame(this.#frame);
  }

  #avoidOverlap = () => {
    cancelAnimationFrame(this.#frame);
    this.#frame = requestAnimationFrame(() => {
      if (!matchMedia('(max-width: 749px)').matches) {
        this.classList.remove('hien-favorites--overlap');
        return;
      }
      const floating = this.#trigger.getBoundingClientRect();
      const targets = document.querySelectorAll('[data-hien-hero] a.button-custom, .hien-trends__link, .hien-quick-view, .hien-footer__signup :is(input, button)');
      const overlaps = [...targets].some((target) => {
        const bounds = target.getBoundingClientRect();
        return bounds.width > 0 && bounds.height > 0 &&
          floating.left < bounds.right && floating.right > bounds.left &&
          floating.top < bounds.bottom && floating.bottom > bounds.top;
      });
      this.classList.toggle('hien-favorites--overlap', overlaps);
    });
  };

  #read() {
    try {
      const stored = JSON.parse(localStorage.getItem(favoriteKey) ?? '[]');
      if (!Array.isArray(stored)) return;
      this.#items = new Map(stored.filter((item) =>
        item && typeof item.title === 'string' && typeof item.url === 'string' &&
        /^\/(?:[\w-]+\/)?products\/[\w-]+(?:[?#].*)?$/.test(item.url)
      ).map((item) => [item.url, item.title]));
    } catch {
      // Keep the in-memory list if storage is unavailable.
    }
  }

  #onStorage = (event) => {
    if (event.key !== favoriteKey && event.key !== null) return;
    this.#read();
    this.#render();
  };

  #onClick = (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest('[data-hien-favorite]');
    if (!button) return;
    const { hienUrl: url, hienTitle: title } = button.dataset;
    if (!url || !title) return;
    const removedFromDialog = this.#list.contains(button);
    const previousIndex = removedFromDialog ? [...this.#list.children].indexOf(button.closest('li')) : -1;
    if (this.#items.has(url)) this.#items.delete(url);
    else this.#items.set(url, title);
    try {
      localStorage.setItem(favoriteKey, JSON.stringify([...this.#items].map(([url, title]) => ({ url, title }))));
    } catch {
      // The current tab still supports favorites.
    }
    this.#render();
    if (removedFromDialog) {
      const next = this.#list.children[Math.min(previousIndex, this.#list.children.length - 1)];
      (next?.querySelector('button') ?? this.#dialog.querySelector('button')).focus();
    }
  };

  #render() {
    this.#list.replaceChildren();
    for (const [url, title] of this.#items) {
      const row = document.createElement('li');
      const link = document.createElement('a');
      link.href = url;
      link.textContent = title;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.dataset.hienFavorite = '';
      remove.dataset.hienUrl = url;
      remove.dataset.hienTitle = title;
      remove.setAttribute('aria-label', this.#label('remove', title));
      const glyph = document.createElement('span');
      glyph.setAttribute('aria-hidden', 'true');
      glyph.textContent = '×';
      remove.append(glyph);
      row.append(link, remove);
      this.#list.append(row);
    }
    this.querySelector('[data-hien-empty]').hidden = this.#items.size > 0;
    this.querySelector('[data-hien-count]').textContent = String(this.#items.size);
    for (const button of document.querySelectorAll('[data-hien-favorite][aria-pressed]')) {
      const saved = this.#items.has(button.dataset.hienUrl);
      button.setAttribute('aria-pressed', String(saved));
      button.setAttribute('aria-label', this.#label(saved ? 'remove' : 'save', button.dataset.hienTitle));
      const heart = button.querySelector('[data-hien-heart]');
      if (heart) heart.textContent = saved ? '♥' : '♡';
    }
  }

  #label(action, title) {
    return this.dataset[action].replace('__TITLE__', title);
  }
}

class HienFooterLinks extends HTMLElement {
  #desktop = matchMedia('(min-width: 750px)');

  connectedCallback() {
    this.#desktop.addEventListener('change', this.#sync);
    this.#sync();
  }

  disconnectedCallback() {
    this.#desktop.removeEventListener('change', this.#sync);
  }

  #sync = () => {
    for (const details of this.querySelectorAll('details')) details.open = this.#desktop.matches;
  };
}

if (!customElements.get('hien-favorites')) customElements.define('hien-favorites', HienFavorites);
if (!customElements.get('hien-footer-links')) customElements.define('hien-footer-links', HienFooterLinks);
