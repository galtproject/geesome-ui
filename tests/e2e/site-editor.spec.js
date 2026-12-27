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
    await field('save-draft').click();
    await expect(field('save-draft')).toBeDisabled();
    await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('editor-draft'))?.revision)).toBe(1);
    await field('publish').click();
    await expect(field('empty-publication')).toBeVisible();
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
    for (const [title, section] of [['Gallery', 'art'], ['Hills', 'photo']]) {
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
    await field('page-item').filter({hasText: 'The coast'}).click();
    await field('set-cover').last().click();
    await expect(field('set-cover').last()).toBeDisabled();
    await shot('theme');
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
    await expect(field('reset-theme')).toHaveText('Use default template');
    await expect(page.locator('body')).not.toContainText('site_editor.');
    await field('reset-theme').click();
    await field('remove-cover').click();
    await field('page-down').click();
    await expect(field('page-title')).toHaveValue('Hills');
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
      await field('save-draft').click();
      await expect(field('editor-error')).toContainText('20 article tags');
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
}
