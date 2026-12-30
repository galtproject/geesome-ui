const path = require('path');
const {test, expect} = require('@playwright/test');
const {captureScreenshot, assertImagesLoaded, assertNoHorizontalOverflow} = require('./screenshot-capture');
const dir = path.resolve(__dirname, '../../.agent/tasks/site-editor/screenshots');

for (const viewport of [{width: 375, height: 667}, {width: 1280, height: 800}]) {
  test('edit, reopen and publish a gallery at ' + viewport.width, async ({page, baseURL}) => {
    const field = name => page.getByTestId(name);
    const shot = async name => {
      await page.waitForFunction(() => Array.from(document.images).every(image => image.complete));
      await assertImagesLoaded(page);
      await assertNoHorizontalOverflow(page);
      await captureScreenshot(page, dir, name + '-' + viewport.width + '.png');
    };
    await page.setViewportSize(viewport);
    await page.goto(baseURL + '/#site-editor');
    await field('open-site').click();
    for (const title of ['Art', 'Photo']) {
      await field('new-section').click();
      await field('section-title').fill(title);
      await field('section-slug').fill(title.toLowerCase());
      await field('add-section').click();
    }
    await expect(field('new-page')).toContainText('New page');
    await field('new-page').click();
    await field('page-title').fill('The coast');
    await field('page-slug').fill('coast');
    await field('page-section').selectOption('art');
    await expect(field('page-include')).not.toBeChecked();
    const text = field('block-text').first();
    await text.fill('MorningEvening');
    await text.evaluate(el => el.setSelectionRange(7, 7));
    const image = async (id, color) => {
      const png = await page.evaluate(fill => {
        const canvas = document.createElement('canvas');
        canvas.width = 180;
        canvas.height = 120;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, 180, 120);
        return canvas.toDataURL();
      }, color);
      return {name: id + '.png', mimeType: 'image/png', buffer: Buffer.from(png.split(',')[1], 'base64')};
    };
    await field('inline-upload').first().setInputFiles(await image(11, '#6d969d'));
    await expect(text).toHaveValue('Morning');
    await expect(field('block-text').last()).toHaveValue('Evening');
    await field('gallery-upload').setInputFiles(await image('failed', '#999'));
    await expect(field('editor-error')).toBeVisible();
    await expect(text).toHaveValue('Morning');
    await field('gallery-upload').setInputFiles([await image(12, '#a46042'), await image(13, '#d6bc8e')]);
    await expect(field('gallery-item')).toHaveCount(2);
    await field('move-up').last().click();
    await expect(field('save-draft')).toBeInViewport({ratio: 1});
    await expect(field('editor-status')).toBeInViewport({ratio: 1});
    await expect(field('editor-status')).toHaveText('Unsaved changes');
    await field('save-draft').click();
    await expect(field('save-draft')).toBeDisabled();
    await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('editor-draft'))?.revision)).toBe(1);
    await field('publish').click();
    await expect(field('empty-publication')).toBeVisible();
    await page.evaluate(() => sessionStorage.setItem('fail-list', 'once'));
    await field('back-sites').click();
    await expect(field('editor-error')).toBeVisible();
    await field('reload-sites').click();
    await expect(field('editor-error')).toHaveCount(0);
    await page.reload();
    await field('open-site').click();
    await expect(field('page-title')).toHaveValue('The coast');
    await expect(field('page-section')).toHaveValue('art');
    await field('page-section').selectOption('photo');
    await field('page-include').check();
    await expect(field('publish')).toBeDisabled();
    await expect(page.locator('img')).toHaveCount(3);
    await shot('editor');
    await field('preview').click();
    await expect(field('local-preview').locator('img')).toHaveCount(3);
    await shot('preview');
    await field('save-draft').click();
    await field('publish').click();
    await field('confirm-publish').click();
    await expect.poll(() => page.evaluate(() => window.__SITE_EDITOR__.at(-1).path)).toBe('user/get-operation-queue/77');
    const calls = await page.evaluate(() => window.__SITE_EDITOR__);
    expect(calls.find(c => c.path.endsWith('/publish')).data).toEqual({revision: 2});
    const saved = calls.find(c => c.path.endsWith('/save')).data.document.pages[0];
    expect(saved).toMatchObject({slug: 'coast', section: 'photo', include: true,
      blocks: [{text: 'Morning'}, {contentId: 11}, {text: 'Evening'}],
      gallery: [{contentId: 13}, {contentId: 12}]});
    await expect(field('editor-error')).toHaveCount(0);
    await expect(field('editor-status')).toContainText('Site published');
    await field('preview').click();
    await field('theme-settings').click();
    await field('theme-id').fill('91');
    await field('apply-theme').click();
    await expect(field('theme-cid')).toContainText('bafy');
    for (const id of ['11', '92']) {
      await field('theme-id').fill(id);
      await field('apply-theme').click();
      await expect(field('editor-error')).toContainText('your own files');
      await expect(field('theme-cid')).toContainText('bafy');
    }
    await field('theme-id').fill('');
    const browse = async () => {
      if (viewport.width === 375) await field('toggle-pages').click();
    };
    for (const [title, section] of [['Gallery', 'art'], ['Hills', 'photo']]) {
      await browse();
      await field('new-page').click();
      await field('page-title').fill(title);
      await field('page-slug').fill(title.toLowerCase());
      await field('page-section').selectOption(section);
    }
    await field('page-up').click();
    await expect(field('page-up')).toBeDisabled();
    await expect(field('page-title')).toHaveValue('Hills');
    await field('cover-upload').setInputFiles(await image(14, '#6d969d'));
    await expect(field('cover-image')).toBeVisible();
    await expect(field('gallery-item')).toHaveCount(0);
    await browse();
    await field('page-item').filter({hasText: 'The coast'}).click();
    await field('set-cover').last().click();
    await expect(field('set-cover').last()).toBeDisabled();
    await shot('gallery');
    await field('save-draft').click();
    await expect(field('save-draft')).toBeDisabled();
    const draft = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('editor-draft')).document);
    expect(await draft()).toMatchObject({
      theme: {directoryContentId: 91, storageId: 'bafy' + 'x'.repeat(55)},
      pages: [{title: 'Hills', coverContentId: 14}, {title: 'Gallery'}, {title: 'The coast', coverContentId: 12}]
    });
    await page.reload();
    await field('open-site').click();
    await field('theme-settings').click();
    await expect(field('theme-cid')).toContainText('bafy');
    await expect(field('cover-image')).toBeVisible();
    await field('template-ids').click();
    await expect(field('theme-cid')).toBeVisible();
    await shot('theme');
    await expect(field('reset-theme')).toHaveText('Use default template');
    await expect(page.locator('body')).not.toContainText('site_editor.');
    await field('reset-theme').click();
    await field('remove-cover').click();
    await field('page-settings').click();
    await field('page-down').click();
    await expect(field('page-title')).toHaveValue('Hills');
    await browse();
    await field('page-item').filter({hasText: 'The coast'}).click();
    await field('page-include').uncheck();
    await field('save-draft').click();
    await field('publish').click();
    await expect(field('empty-publication')).toBeVisible();
    expect(await draft()).not.toHaveProperty('theme');
    expect((await draft()).pages[2]).not.toHaveProperty('coverContentId');
    await page.evaluate(() => sessionStorage.setItem('closed-queue', 'yes'));
    await field('confirm-publish').click();
    await expect(field('editor-error')).toBeVisible();
    await expect(field('publish')).toBeEnabled();
    await page.evaluate(() => {
      const current = JSON.parse(sessionStorage.getItem('editor-draft'));
      sessionStorage.setItem('editor-draft', JSON.stringify({...current, revision: current.revision + 1}));
    });
    await field('page-title').fill('Still editable');
    await field('save-draft').click();
    await expect(field('editor-error')).toContainText('draft changed');
    await expect(field('page-title')).toHaveValue('Still editable');
  });

  test('optional article fields and stable theme selection at ' + viewport.width, async ({page, baseURL}) => {
    const field = name => page.getByTestId(name);
    await page.setViewportSize(viewport);
    await page.goto(baseURL + '/#site-editor');
    await page.evaluate(() => sessionStorage.setItem('editor-draft', JSON.stringify({
      revision: 1,
      document: {
        theme: {storageId: 'bafy' + 'x'.repeat(55), directoryContentId: 91},
        pages: [{title: 'Studio notes', slug: 'studio', blocks: [], gallery: [], section: '', include: true}],
        sections: []
      }
    })));
    await field('open-site').click();
    await field('theme-settings').click();
    await field('reset-theme').click();
    await expect(field('save-draft')).toBeEnabled();
    await field('theme-id').fill('91');
    await field('apply-theme').click();
    await expect(field('theme-cid')).toContainText('bafy');
    await expect(field('save-draft')).toBeDisabled();
    await field('theme-settings').click();
    await field('article-settings').click();
    await expect(field('save-draft')).toBeDisabled();
    await field('article-date').fill('09.10.2026');
    await field('article-summary').fill('A new sculpture');
    for (const invalid of ['x'.repeat(61), Array(21).fill('#art').join('\n')]) {
      await field('article-tags').fill(invalid);
      await field('article-settings').click();
      await field('save-draft').click();
      await expect(field('editor-error')).toContainText('20 article tags');
      await expect(field('article-tags')).toBeFocused();
    }
    await field('article-tags').fill(' #3D \n\n#art');
    await field('save-draft').click();
    await expect(field('save-draft')).toBeDisabled();
    await page.reload();
    await field('open-site').click();
    await field('article-settings').click();
    await expect(field('article-date')).toHaveValue('09.10.2026');
    await expect(field('article-summary')).toHaveValue('A new sculpture');
    await expect(field('article-tags')).toHaveValue('#3D\n#art');
    await assertNoHorizontalOverflow(page);
    await captureScreenshot(page, dir, 'article-' + viewport.width + '.png');
    await field('clear-article').click();
    await expect(field('article-date')).toHaveValue('');
    await field('article-summary').fill(' ');
    await field('save-draft').click();
    await expect(field('save-draft')).toBeDisabled();
    const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('editor-draft')));
    expect(saved.document.pages[0]).not.toHaveProperty('article');
    expect(saved.revision).toBe(3);
  });

  test('navigate and review a 91-page portfolio at ' + viewport.width, async ({page, baseURL}) => {
    const field = name => page.getByTestId(name);
    const mobile = viewport.width === 375;
    const shot = async name => {
      await page.mouse.move(1, 1);
      await assertImagesLoaded(page);
      await assertNoHorizontalOverflow(page);
      await expect(page.locator('body')).not.toContainText('site_editor.');
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await captureScreenshot(page, dir, name + '-' + viewport.width + '.png', {preserveScroll: true});
    };
    await page.setViewportSize(viewport);
    await page.goto(baseURL + '/#site-editor');
    await page.evaluate(() => {
      const sections = ['Illustrations', 'Sculptures', 'Photography', 'Sketchbooks'].map(title =>
        ({title, slug: title.toLowerCase()}));
      const pages = Array.from({length: 91}, (_, i) => ({
        title: i === 0 ? 'The Call of Howard' : i === 90 ? 'Winter light' :
          ['Coastal studies', 'Morning at the harbour', 'The garden', 'After the rain'][i % 4] + ' · ' + (i + 1),
        slug: 'work-' + (i + 1), include: true, section: sections[Math.floor(i / 23)].slug,
        blocks: [{type: 'text', text: 'A series of studies in ink and charcoal, drawn along the northern coast.'}],
        gallery: []
      }));
      sessionStorage.setItem('editor-draft', JSON.stringify({revision: 4, document: {
        sections, pages, theme: {storageId: 'bafy' + 'x'.repeat(55), directoryContentId: 91}
      }}));
    });
    await expect(field('open-site')).toHaveText('Edit pages');
    await shot('sites');
    await field('open-site').click();
    await expect(field('block-text')).toBeInViewport();
    await expect(field('theme-cid')).toBeHidden();
    await shot('workspace');
    if (mobile) await field('toggle-pages').click();
    await expect(field('page-item')).toHaveCount(91);
    await field('page-search').fill('absent');
    await expect(field('page-item')).toHaveCount(0);
    await field('page-search').fill('work-');
    await field('page-item').nth(90).click();
    await expect(field('page-title')).toHaveValue('Winter light');
    if (mobile) await field('toggle-pages').click();
    await expect(field('page-search')).toHaveValue('work-');
    const current = field('page-item').last();
    await expect(current).toHaveAttribute('aria-current', 'page');
    await expect(current).toBeInViewport();
    if (mobile) await expect(current).toBeFocused();
    await shot('navigation');
    await field('rename-section').last().click();
    await expect(field('section-title')).toBeFocused();
    await expect(field('save-draft')).toBeDisabled();
    if (!mobile) {
      await page.setViewportSize({width: 390, height: 844});
      await expect(field('section-title')).toBeInViewport();
    }
    await field('cancel-section').click();
    await page.setViewportSize(viewport);
    await field('rename-section').last().click();
    await field('section-title').fill('Travel sketchbooks');
    await field('add-section').click();
    await expect(field('page-section').locator('option').last()).toHaveText('Travel sketchbooks');
    await field('page-search').fill('winter');
    await expect(field('page-item')).toHaveCount(1);
    await field('page-item').first().press('Enter');
    await field('page-section').selectOption('illustrations');
    await field('page-settings').click();
    await field('page-slug').fill('index');
    await field('page-settings').click();
    await field('save-draft').click();
    await expect(field('page-slug')).toBeFocused();
    await field('page-slug').fill('winter');
    await page.evaluate(() => sessionStorage.setItem('fail-save', 'once'));
    await field('save-draft').click();
    await expect(field('editor-error')).toContainText('try again');
    await expect(field('page-title')).toHaveValue('Winter light');
    await field('save-draft').click();
    await expect(field('editor-status')).toContainText('Draft saved');
    await field('publish').click();
    await expect(field('publish')).toHaveCount(0);
    await expect(field('publication-pages')).toContainText('91');
    await field('publication-pages').click();
    await expect(field('confirm-publish')).toBeInViewport({ratio: 1});
    await expect(field('cancel-publish')).toBeInViewport({ratio: 1});
    await shot('publication');
    await field('cancel-publish').click();
    await expect(field('publish')).toBeFocused();
    await expect(field('page-section')).toHaveValue('illustrations');
    page.once('dialog', dialog => dialog.accept());
    await field('remove-page').click();
    await expect(field('page-title')).toHaveValue('Morning at the harbour · 90');
    if (mobile) await field('toggle-pages').click();
    await expect(field('page-search')).toHaveValue('');
    await expect(field('page-item')).toHaveCount(90);
    await field('new-page').click();
    await expect(field('page-title')).toBeFocused();
    await field('page-title').fill('Work 1');
    await expect(field('page-slug')).toHaveValue('work-1-2');
    await field('page-slug').fill('forest');
    await field('page-title').fill('The forest');
    await expect(field('page-slug')).toHaveValue('forest');
    page.once('dialog', dialog => dialog.dismiss());
    await field('back-sites').click();
    await expect(field('page-title')).toHaveValue('The forest');
  });
}

test('mobile full drawer receives clicks above the overlay', async ({page, baseURL}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(baseURL + '/#site-editor');
  await expect(page.getByTestId('open-site')).toBeVisible();
  // Reproduce the shell stacking context without requiring login or a live node.
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', `
      <div class="md-app md-app-side-drawer" style="position:fixed;inset:0;height:100%">
        <aside class="md-app-drawer md-drawer md-persistent-mini md-theme-default md-permanent-full md-active">
          <button data-testid="drawer-sites" style="margin-top:390px;width:180px;height:40px">My sites</button>
        </aside>
        <div class="md-overlay md-active" data-testid="drawer-overlay"></div>
      </div>`);
  });
  const button = page.getByTestId('drawer-sites');
  await expect(page.getByTestId('drawer-overlay')).toBeInViewport();
  await button.click({timeout: 3000});
  await expect(button).toBeFocused();
});

for (const width of [375, 1280]) {
  test('review indexing only at publication at ' + width, async ({page, baseURL}) => {
    const field = name => page.getByTestId(name);
    const checkbox = field('search-indexing');
    const requests = () => page.evaluate(() => window.__SITE_EDITOR__.filter(c => c.path.endsWith('/publish')).map(c => c.data));
    await page.setViewportSize({width, height: width === 375 ? 667 : 800});
    await page.goto(baseURL + '/#site-editor');
    await page.evaluate(() => sessionStorage.setItem('editor-draft', JSON.stringify({
      revision: 1, document: {pages: [], sections: []}
    })));
    await field('open-site').click();
    await field('publish').click();
    await expect(checkbox).toHaveAccessibleName('Allow search engines to index this site');
    await expect(checkbox).toHaveAccessibleDescription(/Anyone with the link/);
    await expect(checkbox).not.toBeChecked();
    await page.keyboard.press('Tab');
    await expect(checkbox).toBeFocused();
    await page.keyboard.press('Space');
    await expect(checkbox).toBeChecked();
    await field('cancel-publish').click();
    await expect(field('publish')).toBeFocused();
    expect(await requests()).toEqual([]);
    await field('publish').click();
    await expect(checkbox).not.toBeChecked();
    await checkbox.check();
    await page.evaluate(() => sessionStorage.setItem('failed-job', '1'));
    await field('confirm-publish').click();
    await expect(field('editor-error')).toContainText('Publication failed');
    await expect(field('editor-status')).not.toContainText('Site published');
    await page.evaluate(() => {
      sessionStorage.removeItem('failed-job');
      sessionStorage.setItem('waiting-job', '1');
    });
    await field('publish').click();
    await expect(checkbox).not.toBeChecked();
    await checkbox.check();
    await field('confirm-publish').click();
    await expect(field('publish')).toBeDisabled();
    await expect(field('editor-status')).not.toContainText('Site published');
    await expect(field('editor-status')).toContainText('Site published');
    await field('publish').click();
    await expect(checkbox).toBeChecked();
    await assertImagesLoaded(page);
    await assertNoHorizontalOverflow(page);
    await captureScreenshot(page, dir, 'indexing-' + width + '.png');
    await checkbox.uncheck();
    await field('confirm-publish').click();
    await expect(field('editor-status')).toContainText('Site published');
    await field('publish').click();
    await expect(checkbox).not.toBeChecked();
    await checkbox.check();
    await field('back-sites').click();
    await page.evaluate(() => sessionStorage.setItem('legacy', '1'));
    await field('open-site').click();
    await field('publish').click();
    await expect(checkbox).toHaveCount(0);
    await field('confirm-publish').click();
    await expect(field('editor-status')).toContainText('Site published');
    expect(await requests()).toEqual([true, true, false].map(allowSearchIndexing =>
      ({revision: 1, allowSearchIndexing})).concat([{revision: 1}]));
  });
}

async function seedPortfolio(page, count, maxPages) {
  await page.evaluate(({count, maxPages}) => {
    const sections = Array.from({length: 30}, (_, i) => ({title: 'Collection ' + i, slug: 'set-' + i}));
    const pages = Array.from({length: count}, (_, i) => ({
      title: 'Print ' + (i + 1), slug: 'print-' + (i + 1), include: true,
      section: i < count / 2 ? 'set-0' : 'set-1',
      blocks: [{type: 'text', text: 'Original'}], gallery: []
    }));
    sessionStorage.setItem('editor-draft', JSON.stringify({revision: 2, maxPages, document: {sections, pages}}));
  }, {count, maxPages});
}

test('older nodes retain the 100 page limit', async ({page, baseURL}) => {
  await page.goto(baseURL + '/#site-editor');
  await seedPortfolio(page, 100);
  await page.getByTestId('open-site').click();
  await page.getByTestId('toggle-pages').click();
  await expect(page.getByTestId('new-page')).toBeDisabled();
});

for (const width of [375, 1280]) {
  test('browse, revise and review 10000 pages at ' + width, async ({page, baseURL}) => {
    const field = name => page.getByTestId(name);
    const browse = async () => {
      if (width === 375) await field('toggle-pages').click();
    };
    const shot = async name => {
      await page.mouse.move(1, 1);
      await assertImagesLoaded(page);
      await assertNoHorizontalOverflow(page);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await captureScreenshot(page, dir, '10k-' + name + '-' + width + '.png', {preserveScroll: true});
    };
    await page.setViewportSize({width, height: width === 375 ? 667 : 800});
    await page.goto(baseURL + '/#site-editor');
    await seedPortfolio(page, 10000, 10000);
    await field('open-site').click();
    await browse();
    await expect(field('new-page')).toBeDisabled();
    await expect(field('new-section')).toBeDisabled();
    const rows = field('page-item');
    await expect(rows).toHaveCount(100);
    await field('list-next').click();
    await expect(rows.first()).toContainText('Print 101');
    await field('list-previous').click();
    await field('list-range').selectOption('9900');
    await expect(field('list-next')).toBeDisabled();
    await rows.last().click();
    await expect(field('page-title')).toHaveValue('Print 10000');
    await field('block-text').fill('Revised');
    await expect(field('save-draft')).toBeEnabled();
    await browse();
    await expect(rows.last()).toHaveAttribute('aria-current', 'page');
    await expect(rows.last()).toBeInViewport({ratio: 1});
    await shot('navigation');
    await field('page-search').fill('Collection 1');
    await expect(rows.last()).toBeInViewport({ratio: 1});
    await field('page-search').fill('Collection 0');
    await expect(rows).toHaveCount(100);
    await rows.first().click();
    await field('page-title').fill('New print');
    await browse();
    await field('page-search').fill('print-10000');
    await expect(rows).toHaveCount(1);
    await rows.first().click();
    await expect(field('block-text')).toHaveValue('Revised');
    await field('block-text').fill('Original');
    await expect(field('save-draft')).toBeEnabled();
    await browse();
    await field('page-search').fill('');
    await expect(field('list-range')).toHaveValue('9900');
    await expect(rows.last()).toBeInViewport();
    await field('page-search').fill('New print');
    await rows.first().click();
    await field('page-title').fill('Print 1');
    await expect(field('save-draft')).toBeDisabled();
    await field('block-text').fill('First');
    await browse();
    await field('page-search').fill('print-10000');
    await rows.first().click();
    await field('page-settings').click();
    await field('page-up').click();
    await expect(field('page-title')).toHaveValue('Print 10000');
    await field('page-down').click();
    await expect(field('page-down')).toBeDisabled();
    await field('page-up').click();
    await field('block-text').fill('Last');
    await field('preview').click();
    await expect(field('local-preview')).toContainText('Last');
    await page.evaluate(() => sessionStorage.setItem('fail-save', 'once'));
    await field('save-draft').click();
    await expect(field('editor-error')).toContainText('try again');
    await expect(field('save-draft')).toBeEnabled();
    await field('save-draft').click();
    await expect(field('save-draft')).toBeDisabled();
    expect(await page.evaluate(() => {
      const {pages} = JSON.parse(sessionStorage.getItem('editor-draft')).document;
      return [pages.length, pages[0].blocks[0].text, pages[9998].slug, pages[9998].blocks[0].text];
    })).toEqual([10000, 'First', 'print-10000', 'Last']);
    await field('publish').click();
    await field('publication-pages').click();
    await expect(field('review-item')).toHaveCount(100);
    await field('review-range').selectOption('9900');
    await expect(field('review-item').last()).toContainText('/print-9999.html');
    await expect(field('confirm-publish')).toBeInViewport({ratio: 1});
    await shot('review');
    await field('cancel-publish').click();
    await field('preview').click();
    page.once('dialog', dialog => dialog.accept());
    await field('remove-page').click();
    await browse();
    await expect(field('new-page')).toBeEnabled();
    await field('new-page').click();
    await field('page-title').fill('Replacement');
    await browse();
    await expect(field('new-page')).toBeDisabled();
    await expect(field('page-item').first()).toHaveAttribute('aria-current', 'page');
  });
}

test('create again after removing the only unsaved page', async ({page, baseURL}) => {
  const field = name => page.getByTestId(name);
  await page.goto(baseURL + '/#site-editor');
  await field('open-site').click();
  await field('new-page').click();
  await field('page-title').fill('Discard');
  page.once('dialog', dialog => dialog.accept());
  await field('remove-page').click();
  await expect(field('page-title')).toHaveCount(0);
  await expect(field('save-draft')).toBeDisabled();
  await field('new-page').click();
  await expect(field('page-title')).toBeFocused();
  await field('page-title').fill('Keep');
  await expect(field('page-slug')).toHaveValue('keep');
  await field('save-draft').click();
  await expect(field('save-draft')).toBeDisabled();
  await expect(field('page-title')).toHaveValue('Keep');
});

test('show safe recovery guidance for draft limits, publication conflicts and failed jobs', async ({page, baseURL}) => {
  const field = name => page.getByTestId(name);
  const problem = (status, code) => page.evaluate(data =>
    sessionStorage.setItem('editor-problem', JSON.stringify(data)), {status, code, detail: 'private detail'});
  const publish = async () => {
    await field('publish').click();
    await field('confirm-publish').click();
  };
  await page.goto(baseURL + '/#site-editor');
  await seedPortfolio(page, 1, 10000);
  await field('open-site').click();
  await field('page-title').fill('Revised print');
  for (const [code, message] of [
    ['site_editor_too_many_pages', 'page limit'],
    ['site_editor_too_large', 'size limit']
  ]) {
    await problem(413, code);
    await field('save-draft').click();
    await expect(field('editor-error')).toContainText(message);
    await expect(field('editor-error')).not.toContainText('private detail');
    await expect(field('page-title')).toHaveValue('Revised print');
    await expect(field('save-draft')).toBeEnabled();
  }
  await field('save-draft').click();
  await problem(409, 'site_editor_publication_in_progress');
  await publish();
  await expect(field('editor-error')).toContainText('Another publication is in progress');
  await expect(field('editor-error')).not.toContainText('private detail');
  for (const width of [375, 1280]) {
    await page.setViewportSize({width, height: width === 375 ? 667 : 800});
    await expect(field('editor-error')).toBeInViewport({ratio: 1});
    await assertNoHorizontalOverflow(page);
    await assertImagesLoaded(page);
    await captureScreenshot(page, dir, 'publication-conflict-' + width + '.png', {preserveScroll: true});
  }
  for (const [error, message] of [
    ['site editor theme invalid', 'This template cannot be used'],
    ['site editor revision changed', 'draft changed elsewhere'],
    ['site editor image unavailable', 'An image is unavailable'],
    ['site_editor_too_large', 'size limit'],
    ['private detail site_editor_revision_changed', 'Publication failed']
  ]) {
    await page.evaluate(value => sessionStorage.setItem('failed-job', value), error);
    await publish();
    await expect(field('editor-error')).toContainText(message);
    await expect(field('editor-error')).not.toContainText('private detail');
    await expect(field('editor-status')).not.toContainText('Site published');
    await expect(field('publish')).toBeEnabled();
    await assertNoHorizontalOverflow(page);
  }
  await page.evaluate(() => sessionStorage.removeItem('failed-job'));
  await publish();
  await expect(field('editor-status')).toContainText('Site published');
});
