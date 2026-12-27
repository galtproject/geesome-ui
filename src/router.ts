/*
 * Copyright ©️ 2018-2020 Galt•Project Society Construction and Terraforming Company
 * (Founded by [Nikolai Popeka](https://github.com/npopeka)
 *
 * Copyright ©️ 2018-2020 Galt•Core Blockchain Company
 * (Founded by [Nikolai Popeka](https://github.com/npopeka) by
 * [Basic Agreement](ipfs/QmaCiXUmSrP16Gz8Jdzq6AJESY1EAANmmwha15uR3c1bsS)).
 */
import Vue from 'vue';
import Router from 'vue-router';
import MainPage from "./pages/MainPage/MainPage";
import GroupPage from "./pages/GroupPage/GroupPage";
import LoginPage from "./pages/LoginPage/LoginPage";
import GroupLayout from "./pages/GroupPage/GroupLayout/GroupLayout";
import GroupPostPage from "./pages/GroupPage/GroupPostPage/GroupPostPage";
import ActivityPubRemoteObjectsPage from "./pages/GroupPage/ActivityPubRemoteObjectsPage/ActivityPubRemoteObjectsPage";
import NewGroup from "./pages/GroupPage/NewGroup/NewGroup";
import NewUser from "./pages/UsersSection/NewUser/NewUser";
import FileExplorerPage from "./pages/FileExplorerPage/FileExplorerPage";
import ContentPage from "./pages/ContentPage/ContentPage";
import EditGroup from "./pages/GroupPage/EditGroup/EditGroup";
import JoinedGroups from "./pages/GroupsList/JoinedGroups/JoinedGroups";
import AdminedGroups from "./pages/GroupsList/AdminedGroups/AdminedGroups";
import BootNodesPage from "./pages/BootNodesPage/BootNodesPage";
import SetupPage from "./pages/SetupPage/SetupPage";
import CurrentUserProfile from "./pages/UsersSection/UserProfile/CurrentUserProfile/CurrentUserProfile";
import EditProfile from "./pages/UsersSection/UserProfile/EditProfile/EditProfile";
import ChatPage from "./pages/ChatPage/ChatPage";
import UserProfileByStaticId from "./pages/UsersSection/UserProfile/UserProfileByStaticId/UserProfileByStaticId";
import SocNetClient from "./pages/UsersSection/SocNetClient/SocNetClient";
import SocNetChannel from "./pages/UsersSection/SocNetChannel/SocNetChannel";
import SiteEditor from "./pages/UsersSection/SiteEditor/SiteEditor";
import StaticSiteManager from "./pages/UsersSection/StaticSiteManager/StaticSiteManager";
import NewUserRegister from "./pages/UsersSection/NewUser/NewUserRegister/NewUserRegister";
import NewUserInvite from "./pages/UsersSection/NewUser/NewUserInvite/NewUserInvite";
import JoinByInvite from "./pages/UsersSection/JoinByInvite/JoinByInvite";
import EditPassword from "./pages/UsersSection/UserProfile/EditPassword/EditPassword";
import StorageSpacePage from "./pages/StorageSpacePage/StorageSpacePage";
import ActivityPubSourcesPage from "./pages/ActivityPubSourcesPage/ActivityPubSourcesPage";
import BlueskySourcesPage from "./pages/BlueskySourcesPage/BlueskySourcesPage";
import SocialMigrationPage from "./pages/SocialMigrationPage/SocialMigrationPage";

import DesktopClientPage from "./pages/DesktopClientPage/DesktopClientPage";

Vue.use(Router);

export default new Router({
  //mode: 'history',
  routes: [
    {path: "/desktop-client", name: "desktop-client", component: DesktopClientPage},
    {
      path: '',
      name: 'main-page',
      component: MainPage
    },
    {
      path: '/setup',
      name: 'setup',
      component: SetupPage
    },
    {
      path: '/login',
      name: 'login',
      component: LoginPage
    },
    {
      path: '/user/:staticId',
      name: 'user-profile',
      component: UserProfileByStaticId
    },
    {
      path: '/profile',
      name: 'current-user-profile',
      component: CurrentUserProfile
    },
    {
      path: '/profile/soc-net-client/:socNet/:accId',
      name: 'soc-net-client',
      component: SocNetClient
    },
    {
      path: '/profile/soc-net-client/:socNet/:accId/:channelId',
      name: 'soc-net-channel',
      component: SocNetChannel
    },
    {
      path: '/profile/sites',
      name: 'my-sites',
      component: SiteEditor
    },
    {
      path: '/profile/static-site-manager/:type/:id',
      name: 'static-site-manager',
      component: StaticSiteManager
    },
    {
      path: '/profile/edit',
      name: 'current-user-profile-edit',
      component: EditProfile
    },
    {
      path: '/password/edit',
      name: 'current-user-password-edit',
      component: EditPassword
    },
    {
      path: '/chat/:groupId?',
      name: 'chat-page',
      component: ChatPage
    },
    {
      path: '/file-explorer',
      name: 'file-explorer',
      component: FileExplorerPage
    },
    {
      path: '/boot-nodes',
      name: 'boot-nodes',
      component: BootNodesPage
    },
    {
      path: '/storage-space',
      name: 'storage-space',
      component: StorageSpacePage
    },
    {
      path: '/activitypub-sources',
      name: 'activitypub-sources',
      component: ActivityPubSourcesPage
    },
    {
      path: '/bluesky-sources',
      name: 'bluesky-sources',
      component: BlueskySourcesPage
    },
    {
      path: '/social-migration',
      name: 'social-migration',
      component: SocialMigrationPage
    },
    {
      path: '/new-user',
      name: 'new-user',
      component: NewUser,
      children: [
        {
          path: 'register',
          name: 'new-user-register',
          component: NewUserRegister
        },
        {
          path: 'invite',
          name: 'new-user-invite',
          component: NewUserInvite
        }
      ]
    },
    {
      path: '/j/:code',
      name: 'join-by-invite',
      component: JoinByInvite,
    },
    {
      path: '/new-group',
      name: 'new-group',
      component: NewGroup
    },
    {
      path: '/edit-group/:groupId',
      name: 'edit-group',
      component: EditGroup
    },
    {
      path: '/content/:manifestId?',
      name: 'content-page',
      component: ContentPage
    },
    {
      path: '/joined-groups',
      name: 'joined-groups',
      component: JoinedGroups
    },
    {
      path: '/admined-groups',
      name: 'admined-groups',
      component: AdminedGroups
    },
    {
      path: '/group/',
      name: 'group-layout',
      component: GroupLayout,
      children: [
        {
          path: ':groupId',
          name: 'group-page',
          component: GroupPage
        },
        {
          path: ':groupId/activitypub',
          name: 'group-activitypub-review',
          component: ActivityPubRemoteObjectsPage
        },
        {
          path: ':groupId/posts/:postId',
          name: 'group-post-page',
          component: GroupPostPage
        }
      ]
    },
    {
      path: '*', redirect: '/'
    }
  ]
})
