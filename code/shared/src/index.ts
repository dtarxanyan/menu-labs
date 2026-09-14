// Exists so each app can prove it imports `shared` through the workspace package and
// never through a relative path (ML-0001, acceptance criterion on shared imports).
export type SharedTypeCheck = {
  source: 'shared';
};
