declare const __ORCA_PERSONAL_BUILD__: boolean
export const isPersonalBuild =
  typeof __ORCA_PERSONAL_BUILD__ === 'boolean' && __ORCA_PERSONAL_BUILD__
