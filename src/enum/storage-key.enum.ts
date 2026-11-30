const PREFIX = "nexus";

export enum StorageKey {
  SIDEBAR_STATE = `${PREFIX}:sidebar-state`,

  ACCESS_TOKEN = `${PREFIX}:access-token`,
  SESSION_ID = `${PREFIX}:session-id`,
  USER_ID = `${PREFIX}:user-id`,
  USER_ACCESS = `${PREFIX}:user-access`,
  REMEMBER_LOGIN = `${PREFIX}:remember-login`,

  THEME_STORAGE_KEY = `${PREFIX}:tenant-theme`,
}
