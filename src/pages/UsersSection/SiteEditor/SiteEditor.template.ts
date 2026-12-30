module.exports = `
<div class="site-editor container-page">
  <header class="se-row">
    <div>
      <button v-if="site" class="se-link" data-testid="back-sites" :disabled="busy" @click="back">← {{t('sites')}}</button>
      <h1>{{site ? site.title || site.name || '#' + site.id : t('sites')}}</h1>
    </div>
    <a v-if="site && site.link" :href="site.link" target="_blank" rel="noopener noreferrer">{{t('open')}} ↗</a>
  </header>
  <div class="se-bar" v-if="!confirming">
    <div v-if="site" class="se-row">
      <button v-if="page" class="se-mobile" data-testid="toggle-pages" :disabled="busy || !!section || !!queueId" @click="toggleList">
        {{browsing ? t('edit') : t('pages') + ' · ' + document.pages.length}}
      </button>
      <span class="se-current" v-if="page">{{page.title || t('untitled')}}</span>
      <button data-testid="save-draft" :class="{'se-primary': dirty}" :disabled="busy || !dirty || !!section || !!queueId" @click="save">{{t('save')}}</button>
      <button ref="publish" data-testid="publish" :class="{'se-primary': !dirty && revision}" :disabled="busy || !!queueId || dirty || !revision || !!section" @click="reviewPublication">{{t('publish')}}</button>
    </div>
    <p role="status" data-testid="editor-status">{{busy || queueId ? status || t('working') : dirty ? t('unsaved') : status}}</p>
    <div v-if="error" class="se-error" ref="error" tabindex="-1" data-testid="editor-error" role="alert">
      {{error}}
      <button v-if="queueId" :disabled="busy" @click="perform(poll, 'pollError')">{{t('check')}}</button>
      <button v-else-if="!site" data-testid="reload-sites" :disabled="busy" @click="listSites(offset)">{{t('refresh')}}</button>
    </div>
  </div>
  <template v-if="!site">
    <p v-if="!sites.length && !busy && !error">{{t('empty')}}</p>
    <article v-for="item in sites" :key="item.id" class="se-row se-card">
      <h2>{{item.title || item.name || '#' + item.id}}</h2>
      <div class="se-row">
        <a v-if="item.link" :href="item.link" target="_blank" rel="noopener noreferrer">{{t('open')}} ↗</a>
        <template v-if="item.entityType === 'group'">
          <router-link v-if="$router" :to="{name:'static-site-manager', params:{type:'group',id:item.entityId}}">{{t('settings')}}</router-link>
          <button class="se-primary" :disabled="busy" data-testid="open-site" @click="open(item)">{{t('manage')}}</button>
        </template>
      </div>
    </article>
    <nav v-if="total > pageSize" class="se-row">
      <button :disabled="busy || !offset" @click="listSites(offset-pageSize)">{{t('previous')}}</button>
      <button :disabled="busy || offset+pageSize >= total" @click="listSites(offset+pageSize)">{{t('next')}}</button>
    </nav>
  </template>
  <section v-else-if="confirming" class="se-card">
    <h2 ref="review" tabindex="-1">{{t('confirm')}}</h2>
    <p v-if="included.length">{{t('scope')}}</p>
    <p v-else class="se-error" data-testid="empty-publication">{{t('emptyPublication')}}</p>
    <details v-if="included.length">
      <summary data-testid="publication-pages">{{t('pages')}} · {{included.length}}</summary>
      <page-ranges name="review" :count="included.length" :offset="reviewOffset" @change="changeReview"></page-ranges>
      <ul ref="reviewList"><li data-testid="review-item" v-for="item in included.slice(reviewOffset, reviewOffset+rangeSize)" :key="item.slug">{{item.title}} · /{{item.slug}}.html</li></ul>
    </details>
    <div v-if="publishedIndexing !== null" class="se-indexing">
      <label class="se-check">
        <input type="checkbox" v-model="reviewIndexing" data-testid="search-indexing" aria-describedby="se-indexing-hint">
        {{t('searchIndexing')}}
      </label>
      <p class="se-note" id="se-indexing-hint">{{t('searchIndexingHint')}}</p>
    </div>
    <button class="se-primary" data-testid="confirm-publish" @click="publish">{{t('publish')}}</button>
    <button data-testid="cancel-publish" @click="confirming = false; $nextTick(() => $refs.publish.focus())">{{t('cancel')}}</button>
  </section>
  <fieldset v-if="site" v-show="!confirming" class="se-layout" :class="{'se-browse': browsing || section || !page}" :disabled="busy || !!queueId">
    <details ref="theme" class="se-theme">
      <summary data-testid="theme-settings">{{t('theme')}} · {{document.theme ? t('customTheme') : t('defaultTheme')}}</summary>
      <div class="se-stack">
        <div v-if="document.theme">
          <details><summary data-testid="template-ids">{{t('technical')}}</summary>
            <small data-testid="theme-cid">#{{document.theme.directoryContentId}} · CID {{document.theme.storageId}}</small>
          </details>
          <button class="se-link" data-testid="reset-theme" @click="resetTheme">{{t('resetTheme')}}</button>
        </div>
        <form class="se-row" @submit.prevent="applyTheme">
          <label>{{t('themeId')}}<input data-testid="theme-id" inputmode="numeric" pattern="[1-9][0-9]*" required v-model.trim="themeId"></label>
          <button data-testid="apply-theme" :disabled="!themeId">{{t('applyTheme')}}</button>
        </form>
        <p class="se-note">{{t('themeHint')}}</p>
      </div>
    </details>
    <aside>
      <div class="se-row">
        <h2>{{t('pages')}} · {{document.pages.length}}</h2>
        <button data-testid="new-page" :disabled="!!section || document.pages.length >= maxPages" @click="createPage">+ {{t('newPage')}}</button>
      </div>
      <button v-if="!section" class="se-link" data-testid="new-section" :disabled="document.sections.length >= 30" @click="startSection()">+ {{t('newSection')}}</button>
      <form v-else @submit.prevent="saveSection" class="se-stack">
        <label>{{t('sectionTitle')}}<input ref="sectionTitle" data-testid="section-title" maxlength="160" v-model="section.title"></label>
        <label v-if="!section.editing">{{t('slug')}}<input data-testid="section-slug" maxlength="80" v-model="section.slug" placeholder="photo"></label>
        <div class="se-row">
          <button type="submit" class="se-primary" data-testid="add-section">{{section.editing ? t('rename') : t('add')}}</button>
          <button type="button" data-testid="cancel-section" @click="section = null; error = ''; revealCurrent(true)">{{t('cancel')}}</button>
        </div>
      </form>
      <input v-if="page" type="search" ref="search" data-testid="page-search" :aria-label="t('search')" :placeholder="t('search')" v-model="query" @input="listOffset = null; revealCurrent()">
      <page-ranges name="list" :count="resultCount" :offset="rangeStart" @change="changeRange"></page-ranges>
      <div class="se-list" ref="list">
        <p v-if="!results.length" role="status">{{t('noResults')}}</p>
        <nav v-for="group in visibleGroups" :key="group.slug">
          <div class="se-row">
            <strong>{{group.title}} · {{group.count}}</strong>
            <button class="se-link" data-testid="rename-section" v-if="group.slug" :disabled="!!section" @click="startSection(group)">{{t('rename')}}</button>
          </div>
          <button v-for="item in group.pages" :disabled="!!section" class="se-item" data-testid="page-item" :aria-current="item === page ? 'page' : null" @click="select(document.pages.indexOf(item))">
            {{item.title || t('untitled')}} <small v-if="!item.include">{{t('draft')}}</small>
          </button>
        </nav>
      </div>
    </aside>
    <main v-if="page" class="se-card se-stack">
      <div class="se-row">
        <h2 tabindex="-1" ref="heading">{{preview ? t('local') : t('edit')}}</h2>
        <button data-testid="preview" @click="preview = !preview">{{preview ? t('edit') : t('preview')}}</button>
      </div>
      <article v-if="preview" class="se-preview" data-testid="local-preview">
        <h1>{{page.title}}</h1>
        <template v-for="block in page.blocks">
          <p v-if="block.type === 'text'">{{block.text}}</p>
          <img v-else-if="images[block.contentId]" :src="images[block.contentId]" :alt="block.alt">
          <span v-else>{{t('missing')}}</span>
        </template>
        <div class="se-gallery">
          <template v-for="image in page.gallery">
            <img v-if="images[image.contentId]" :src="images[image.contentId]" :alt="image.alt">
            <span v-else>{{t('missing')}}</span>
          </template>
        </div>
      </article>
      <template v-else>
        <div class="se-pair">
          <label>{{t('title')}}<input ref="pageTitle" data-testid="page-title" maxlength="160" v-model="page.title" @input="suggestSlug($event.target.value)"></label>
          <label>{{t('section')}}
            <select data-testid="page-section" v-model="page.section" @change="listOffset = null; revealCurrent()">
              <option v-for="group in groups" :value="group.slug">{{group.title}}</option>
            </select>
          </label>
        </div>
        <label class="se-check"><input type="checkbox" data-testid="page-include" v-model="page.include"> {{t('include')}}</label>
        <details ref="options">
          <summary data-testid="page-settings">{{t('options')}}</summary>
          <div class="se-stack">
            <label>{{t('slug')}}<input ref="slug" data-testid="page-slug" @input="autoSlug = false" maxlength="80" v-model="page.slug" placeholder="dark-cream"></label>
            <div v-if="siblings.length > 1" class="se-row">
              <span>{{t('order')}} · {{position+1}} / {{siblings.length}}</span>
              <div>
                <button data-testid="page-up" :disabled="position===0" @click="movePage(-1)">↑ {{t('up')}}</button>
                <button data-testid="page-down" :disabled="position===siblings.length-1" @click="movePage(1)">↓ {{t('down')}}</button>
              </div>
            </div>
          </div>
        </details>
        <h3>{{t('body')}}</h3>
        <p class="se-note">{{t('files')}}</p>
        <template v-for="(block,i) in page.blocks">
          <div class="se-paragraph" v-if="block.type === 'text'">
            <textarea rows="4" data-testid="block-text" maxlength="20000" v-model="block.text" :aria-label="t('paragraph')+' '+(i+1)"></textarea>
            <label class="se-file">{{t('insert')}}<input type="file" data-testid="inline-upload" :accept="accept" @change="upload($event,i)"></label>
          </div>
          <div v-else class="se-media">
            <img v-if="images[block.contentId]" :src="images[block.contentId]" :alt="block.alt">
            <span v-else>{{t('missing')}}</span>
            <label>{{t('alt')}}<input maxlength="500" v-model="block.alt"></label>
            <button data-testid="remove-inline" @click="page.blocks.splice(i,1)">{{t('remove')}}</button>
          </div>
        </template>
        <button v-if="!page.blocks.length" @click="page.blocks.push({type:'text',text:''})">+ {{t('paragraph')}}</button>
        <div class="se-row">
          <h3>{{t('cover')}}</h3>
          <template v-if="page.coverContentId">
            <img class="se-cover" data-testid="cover-image" v-if="images[page.coverContentId]" :src="images[page.coverContentId]" :alt="t('cover')">
            <span v-else>{{t('missing')}}</span>
            <button class="se-link" data-testid="remove-cover" @click="$delete(page,'coverContentId')">{{t('removeCover')}}</button>
          </template>
          <label class="se-file">{{t('uploadCover')}}<input type="file" data-testid="cover-upload" :accept="accept" @change="upload($event,-1,true)"></label>
        </div>
        <details :key="selected" class="se-article">
          <summary data-testid="article-settings">{{t('article')}}</summary>
          <div class="se-stack">
            <label>{{t('articleDate')}}
              <input data-testid="article-date" maxlength="32" :value="page.article ? page.article.date : ''" @input="editArticle('date',$event.target.value)">
            </label>
            <label>{{t('summary')}}
              <textarea data-testid="article-summary" rows="3" maxlength="1000" :value="page.article ? page.article.summary : ''" @input="editArticle('summary',$event.target.value)"></textarea>
            </label>
            <label>{{t('tags')}}
              <textarea ref="tags" data-testid="article-tags" rows="3" :value="page.article ? page.article.tags.join('\\n') : ''" @input="editArticle('tags',$event.target.value)"></textarea>
            </label>
            <div v-if="page.article"><button class="se-link" data-testid="clear-article" @click="$delete(page,'article')">{{t('clearArticle')}}</button></div>
          </div>
        </details>
        <div class="se-row">
          <h3>{{t('gallery')}} · {{page.gallery.length}}</h3>
          <label class="se-file">+ {{t('upload')}}<input type="file" data-testid="gallery-upload" :accept="accept" multiple @change="upload($event)"></label>
        </div>
        <div v-if="page.gallery.length" class="se-gallery">
          <div v-for="(image,i) in page.gallery" data-testid="gallery-item" class="se-stack">
            <img v-if="images[image.contentId]" :src="images[image.contentId]" :alt="image.alt">
            <span v-else>{{t('missing')}}</span>
            <label>{{t('alt')}}<input maxlength="500" v-model="image.alt"></label>
            <button data-testid="set-cover" :disabled="page.coverContentId===image.contentId" @click="$set(page,'coverContentId',image.contentId)">
              {{page.coverContentId===image.contentId ? t('cover') : t('setCover')}}
            </button>
            <div class="se-row">
              <button data-testid="move-up" :disabled="i===0" :aria-label="t('earlier')" @click="move(i,-1)">←</button>
              <button data-testid="move-down" :disabled="i===page.gallery.length-1" :aria-label="t('later')" @click="move(i,1)">→</button>
              <button data-testid="remove-image" class="se-link" @click="page.gallery.splice(i,1)">{{t('remove')}}</button>
            </div>
          </div>
        </div>
        <div><button class="se-link" data-testid="remove-page" @click="removePage">{{t('removePage')}}</button></div>
      </template>
    </main>
    <main v-else class="se-card">
      <h2>{{t('start')}}</h2>
      <p>{{t('startHint')}}</p>
    </main>
  </fieldset>
</div>`;
