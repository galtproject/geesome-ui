import './SiteEditor.scss';

const isEqual = require('lodash/isEqual');
const cloneDeep = require('lodash/cloneDeep');
const base = 'render/static-site-generator/';
const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const pageSize = 20;
const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

export default {
  template: require('./SiteEditor.template'),
  data() {
    return {
      sites: [], offset: 0, total: 0, pageSize, site: null, document: null,
      themeId: '', revision: 0, saved: null, selected: 0, images: {}, section: null,
      query: '', browsing: false, autoSlug: false, preview: false, confirming: false, status: '', error: '', busy: false,
      publishedIndexing: null, reviewIndexing: null,
      queueId: null, timer: null, accept: imageTypes.join(',')
    };
  },
  computed: {
    page() {
      return this.document && this.document.pages[this.selected];
    },
    siblings() {
      return this.page ? this.document.pages.filter(item => item.section === this.page.section) : [];
    },
    position() {
      return this.siblings.indexOf(this.page);
    },
    dirty() {
      return this.document && !isEqual(this.saved, this.document);
    },
    included() {
      return this.document.pages.filter(page => page.include);
    },
    results() {
      const term = this.query.trim().toLowerCase();
      if (!term) return this.groups;
      return this.groups.map(group => ({
        ...group, pages: group.pages.filter(item =>
          [group.title, item.title, item.slug].some(value => value.toLowerCase().includes(term)))
      })).filter(group => group.pages.length);
    },
    groups() {
      return [{slug: '', title: this.t('standalone')}, ...this.document.sections].map(section => ({
        ...section, pages: this.document.pages.filter(page => page.section === section.slug)
      }));
    }
  },
  created() {
    this.listSites(0);
    window.addEventListener('beforeunload', this.beforeUnload);
  },
  beforeDestroy() {
    clearTimeout(this.timer);
    window.removeEventListener('beforeunload', this.beforeUnload);
  },
  beforeRouteLeave(to, from, next) {
    next(this.mayLeave());
  },
  methods: {
    t(key) {
      return this.$locale.get('site_editor.' + key);
    },
    mayLeave() {
      return (!this.dirty && !this.busy && !this.section) || window.confirm(this.t('leave'));
    },
    beforeUnload(event) {
      if (this.dirty || this.busy || this.section) {
        event.preventDefault();
        event.returnValue = '';
      }
    },
    message(error, fallback) {
      const detail = (error && error.response && error.response.data) || error;
      const code = detail && (detail.code || detail.message || detail);
      const keys = ['site_editor_revision_changed', 'site_editor_unmanaged_composition',
        'site_editor_site_unavailable', 'site_editor_image_unavailable', 'site_editor_too_large',
        'site_editor_theme_invalid', 'site_editor_theme_unavailable'];
      return this.t(keys.find(key => String(code).includes(key)) || fallback);
    },
    async perform(action, fallback) {
      if (this.busy) return;
      this.busy = true;
      this.error = this.status = '';
      try {
        await action();
      } catch (e) {
        this.status = '';
        this.error = this.message(e, fallback);
        this.$nextTick(() => this.$refs.error && this.$refs.error.focus());
      } finally {
        this.busy = false;
      }
    },
    listSites(offset) {
      return this.perform(async () => {
        const {list, total} = await this.$geesome.postRequest(base + 'get-list', {limit: pageSize, offset});
        this.sites = await Promise.all(list.map(async site => {
          const id = site.storageId || site.staticId;
          return {...site, link: id ? await this.$geesome.getContentLink(id) + '/' : ''};
        }));
        this.total = total;
        this.offset = offset;
      }, 'listError');
    },
    request(site, action, body = {}) {
      return this.$geesome.postRequest(base + 'editor/' + site.id + '/' + action, body);
    },
    open(site) {
      return this.perform(async () => {
        const {document, revision, allowSearchIndexing} = await this.request(site, 'load');
        this.publishedIndexing = typeof allowSearchIndexing === 'boolean' ? allowSearchIndexing : null;
        this.site = site;
        this.query = '';
        this.themeId = '';
        this.document = document;
        this.saved = cloneDeep(document);
        this.revision = revision;
        this.select(0);
      }, 'loadError');
    },
    back() {
      if (!this.mayLeave()) return;
      clearTimeout(this.timer);
      this.confirming = false;
      this.reviewIndexing = this.publishedIndexing = null;
      this.queueId = this.document = this.site = this.section = null;
      this.images = {};
      this.listSites(this.offset);
    },
    revealCurrent(focus = false) {
      this.$nextTick(() => {
        const list = this.$refs.list;
        if (!list || !list.clientHeight) return;
        const row = list.querySelector('[aria-current]');
        if (row && (row.offsetTop < list.scrollTop ||
            row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)) {
          list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
        }
        if (focus && (row || this.$refs.search)) (row || this.$refs.search).focus({preventScroll: true});
      });
    },
    toggleList() {
      this.browsing = !this.browsing;
      this.$el.scrollIntoView({block: 'start'});
      if (this.browsing) this.revealCurrent(true);
      else this.$nextTick(() => this.$refs.heading.focus({preventScroll: true}));
    },
    select(index) {
      this.selected = index;
      this.preview = this.confirming = false;
      this.browsing = this.autoSlug = false;
      this.$nextTick(() => {
        if (this.$refs.options) this.$refs.options.open = false;
        if (this.$refs.theme) this.$refs.theme.open = false;
        this.$el.scrollIntoView({block: 'start'});
        if (this.$refs.heading) this.$refs.heading.focus({preventScroll: true});
      });
      this.revealCurrent();
      if (!this.page) return;
      const images = this.images;
      for (const item of [...this.page.blocks, ...this.page.gallery, {contentId: this.page.coverContentId}]) {
        const id = item.contentId;
        if (!id || id in images) continue;
        this.$set(images, id, null);
        this.$geesome.getDbContent(id)
          .then(file => this.$geesome.getContentLink(file.storageId))
          .then(url => this.$set(images, id, url))
          .catch(() => this.$set(images, id, false));
      }
    },
    applyTheme() {
      return this.perform(async () => {
        const id = Number(this.themeId);
        if (!Number.isSafeInteger(id) || id < 1) throw new Error('invalid directory ID');
        const file = await this.$geesome.getDbContent(id);
        if (!file || file.mimeType !== 'directory' || !file.storageId) throw new Error('invalid directory');
        // Public metadata omits the owner, so confirm the exact row in the owner's library.
        const owned = file.userId ? file : await this.$geesome.getDbContentByStorageId(file.storageId);
        if (!owned || Number(owned.id) !== id || !owned.userId || Number(owned.userId) !== Number(this.site.userId)
            || owned.storageId !== file.storageId || owned.isRemote || owned.isDeleted || owned.encryptedManifestStorageId) {
          throw new Error('unavailable directory');
        }
        this.$set(this.document, 'theme', {directoryContentId: id, storageId: owned.storageId});
        this.themeId = '';
      }, 'site_editor_theme_unavailable');
    },
    resetTheme() {
      this.$delete(this.document, 'theme');
      this.themeId = this.error = '';
    },
    movePage(delta) {
      const other = this.siblings[this.position + delta];
      if (!other) return;
      const pages = this.document.pages;
      const target = pages.indexOf(other);
      const current = this.page;
      this.$set(pages, this.selected, other);
      this.$set(pages, target, current);
      this.selected = target;
      this.revealCurrent();
    },
    suggestSlug(title) {
      if (!this.autoSlug) return;
      const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 76).replace(/^-|-$/g, '');
      const slug = base === 'index' || base.startsWith('section-') ? 'p-' + base : base;
      let candidate = slug;
      for (let i = 2; slug && this.document.pages.some(p => p !== this.page && p.slug === candidate); i++) {
        candidate = slug.slice(0, 76).replace(/-$/, '') + '-' + i;
      }
      this.page.slug = candidate;
    },
    createPage() {
      this.query = '';
      this.document.pages.push({title: '', slug: '', section: '', include: false,
        blocks: [{type: 'text', text: ''}], gallery: []});
      this.select(this.document.pages.length - 1);
      this.autoSlug = true;
      this.$nextTick(() => {
        this.$refs.options.open = true;
        this.$refs.pageTitle.focus({preventScroll: true});
      });
    },
    removePage() {
      if (!window.confirm(this.t('removePageConfirm'))) return;
      const pages = this.document.pages;
      pages.splice(this.selected, 1);
      const next = Math.max(0, Math.min(this.selected, pages.length - 1));
      if (!pages.length || !this.results.some(group => group.pages.includes(pages[next]))) this.query = '';
      this.select(next);
    },
    startSection(group) {
      this.section = group ? {slug: group.slug, title: group.title, editing: true} : {title: '', slug: ''};
      this.$nextTick(() => this.$refs.sectionTitle.focus());
    },
    saveSection() {
      const {title, slug, editing} = this.section;
      if (!title.trim() || !slugPattern.test(slug) ||
          (!editing && this.document.sections.some(section => section.slug === slug))) {
        this.error = this.t('sectionError');
        return;
      }
      if (editing) this.document.sections.find(section => section.slug === slug).title = title;
      else this.document.sections.push({title, slug});
      this.section = null;
      this.revealCurrent(true);
      this.error = '';
    },
    editArticle(field, value) {
      if (!this.page.article) this.$set(this.page, 'article', {date: '', summary: '', tags: []});
      this.page.article[field] = field === 'tags' ? value.split('\n') : value;
    },
    invalidPage(index, field, message) {
      this.error = this.t(message);
      this.select(index);
      this.$nextTick(() => {
        const input = this.$refs[field];
        const panel = input.closest('details');
        if (panel) panel.open = true;
        input.focus();
        input.scrollIntoView({block: 'center'});
      });
    },
    save() {
      if (this.busy || this.section || this.queueId) return;
      const seen = new Set();
      for (const [index, page] of this.document.pages.entries()) {
        if (!page.title.trim() || !slugPattern.test(page.slug) || seen.has(page.slug) ||
            page.slug === 'index' || page.slug.startsWith('section-')) {
          return this.invalidPage(index, page.title.trim() ? 'slug' : 'pageTitle', 'pageError');
        }
        const article = page.article;
        if (article) {
          const tags = article.tags.map(tag => tag.trim()).filter(Boolean);
          if (tags.length > 20 || tags.some(tag => tag.length > 60)) {
            return this.invalidPage(index, 'tags', 'tagsError');
          }
          if (!article.date.trim() && !article.summary.trim() && !tags.length) this.$delete(page, 'article');
          else article.tags = tags;
        }
        seen.add(page.slug);
      }
      return this.perform(async () => {
        const {document, revision} = await this.request(this.site, 'save', {
          revision: this.revision, document: this.document
        });
        this.document = document;
        this.revision = revision;
        this.saved = cloneDeep(document);
        this.autoSlug = false;
        this.status = this.t('saved');
      }, 'saveError');
    },
    upload(event, index = -1, cover = false) {
      const files: File[] = Array.from(event.target.files);
      event.target.value = '';
      if (!files.length) return;
      const {blocks, gallery} = this.page;
      const inline = index >= 0;
      const cursor = inline ? event.target.closest('.se-paragraph').querySelector('textarea').selectionStart : 0;
      return this.perform(async () => {
        if ((inline && blocks.length > 98) || (!cover && !inline && gallery.length + files.length > 100)
            || files.some(file => !imageTypes.includes(file.type) || file.size > 32 * 1024 * 1024)) {
          this.error = this.t('fileLimit');
          return;
        }
        for (const [i, file] of files.entries()) {
          this.status = this.t('uploading') + ' ' + (i + 1) + ' / ' + files.length;
          const {id, storageId} = await this.$geesome.saveFile(file, {async: true});
          if (!id || !storageId) throw new Error('upload');
          this.$set(this.images, id, await this.$geesome.getContentLink(storageId));
          const image = {contentId: Number(id), alt: ''};
          if (cover) {
            this.$set(this.page, 'coverContentId', image.contentId);
          } else if (inline) {
            const text = blocks[index].text;
            blocks.splice(index, 1, {type: 'text', text: text.slice(0, cursor)},
              {type: 'image', ...image}, {type: 'text', text: text.slice(cursor)});
          } else {
            gallery.push(image);
          }
        }
        this.status = '';
      }, 'uploadError');
    },
    move(index, delta) {
      const gallery = this.page.gallery;
      gallery.splice(index + delta, 0, gallery.splice(index, 1)[0]);
    },
    reviewPublication() {
      this.reviewIndexing = this.publishedIndexing;
      this.confirming = true;
      this.$nextTick(() => {
        this.$el.scrollIntoView({block: 'start'});
        this.$refs.review.focus({preventScroll: true});
      });
    },
    publish() {
      if (!this.revision || this.busy || this.dirty || this.queueId || !this.confirming) return;
      this.confirming = false;
      return this.perform(async () => {
        const changes = this.reviewIndexing === this.publishedIndexing ? {} : {allowSearchIndexing: this.reviewIndexing};
        const job = await this.request(this.site, 'publish', {revision: this.revision, ...changes});
        if (!job.id) throw new Error('Missing publication job');
        this.queueId = job.id;
      }, 'publishError').then(() => {
        if (this.queueId) return this.perform(this.poll, 'pollError');
      });
    },
    async poll() {
      const id = this.queueId;
      this.status = this.t('publishing');
      const queue = await this.$geesome.postRequest('user/get-operation-queue/' + id, {});
      if (this._isDestroyed || this.queueId !== id) return;
      const op = queue.asyncOperation;
      if ((!op && queue.isWaiting === true) || (op && op.inProcess && !op.errorMessage)) {
        this.timer = setTimeout(() => this.perform(this.poll, 'pollError'), 2000);
        return;
      }
      this.queueId = null;
      const result = op && !op.cancel && !op.errorType && !op.errorMessage && op.inProcess === false &&
        (typeof op.output === 'string' ? JSON.parse(op.output) : op.output);
      if (!result || !result.storageId) {
        this.status = '';
        this.error = this.t('publishError');
        return;
      }
      this.publishedIndexing = this.reviewIndexing;
      this.site.link = await this.$geesome.getContentLink(result.storageId) + '/';
      this.status = this.t('published');
    }
  }
};
