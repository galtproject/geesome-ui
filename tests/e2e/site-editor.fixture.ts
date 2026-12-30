import Vue from 'vue';
import Vuex from 'vuex';
import locale from '@galtproject/vue-locale';

const messages = require('../../locale/en.json');

export function mountSiteFixture() {
  const calls = [];
  (window as any).__SITE_EDITOR__ = calls;
  Vue.use(Vuex);
  Vue.use(locale.plugin, {Vuex});
  Vue.prototype.$locale.init({lang: 'en', extend: {en: messages}});
  Vue.prototype.$geesome = {
    async postRequest(path, data) {
      calls.push({path, data: JSON.parse(JSON.stringify(data || {}))});
      if (path === 'render/static-site-generator/get-list') {
        if (sessionStorage.getItem('fail-list')) {
          sessionStorage.removeItem('fail-list');
          throw new Error('Offline');
        }
        return {total: 1, list: [{id: 42, userId: 7, entityType: 'group', entityId: '23', title: 'Studio', name: 'studio'}]};
      }
      if (path === 'user/get-operation-queue/77') {
        if (sessionStorage.getItem('waiting-job')) {
          sessionStorage.removeItem('waiting-job');
          return {isWaiting: true, asyncOperation: null};
        }
        const errorMessage = sessionStorage.getItem('failed-job');
        if (errorMessage) {
          return {asyncOperation: {inProcess: false, errorMessage, output: {storageId: 'stale'}}};
        }
        if (sessionStorage.getItem('closed-queue')) {
          return {isWaiting: false, asyncOperation: null};
        }
        return {asyncOperation: {inProcess: false, errorMessage: null, output: JSON.stringify({storageId: 'published'})}};
      }
      const saved = JSON.parse(sessionStorage.getItem('editor-draft') || 'null') ||
        {revision: 0, document: {pages: [], sections: []}};
      const prefix = 'render/static-site-generator/editor/42/';
      if (path === prefix + 'load') {
        return sessionStorage.getItem('legacy') ? saved : {...saved, allowSearchIndexing: false};
      }
      if (data.revision !== saved.revision) {
        throw {code: 'site_editor_revision_changed'};
      }
      const problem = sessionStorage.getItem('editor-problem');
      if (problem) {
        sessionStorage.removeItem('editor-problem');
        throw JSON.parse(problem);
      }
      if (path === prefix + 'save') {
        if (sessionStorage.getItem('fail-save')) {
          sessionStorage.removeItem('fail-save');
          throw new Error('Offline');
        }
        const updated = {revision: saved.revision + 1, document: data.document};
        sessionStorage.setItem('editor-draft', JSON.stringify(updated));
        return JSON.parse(JSON.stringify(updated));
      }
      if (path === prefix + 'publish') {
        return {id: 77};
      }
      throw new Error('Unexpected request ' + path);
    },
    async saveFile(file) {
      if (file.name === 'failed.png') {
        throw new Error('Upload failed');
      }
      const id = Number(file.name.split('.')[0]);
      const url = await new Promise<string>(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(file);
      });
      sessionStorage.setItem('image-' + id, url);
      return this.getDbContent(id);
    },
    async getDbContentByStorageId(storageId) {
      return {id: 91, userId: 7, mimeType: 'directory', storageId};
    },
    async getDbContent(id) {
      if (id === 91 || id === 92) {
        return {id, storageId: 'bafy' + 'x'.repeat(55), mimeType: 'directory'};
      }
      return {id, storageId: 'image-' + id, mimeType: 'image/png'};
    },
    async getContentLink(id) {
      return sessionStorage.getItem(id) || '/ipfs/' + id;
    }
  };
}
