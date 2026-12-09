// Enforces the dependency direction in docs/ARCHITECTURE.md §4.
module.exports = {
  forbidden: [
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'shared-is-pure',
      severity: 'error',
      from: { path: '^public/shared/' },
      to: { pathNot: '^public/shared/' },
    },
    {
      name: 'core-is-pure',
      severity: 'error',
      from: { path: '^src/core/' },
      to: { pathNot: '^(src/core/|public/shared/)' },
    },
    {
      name: 'api-not-api',
      severity: 'error',
      comment: 'API handlers do not import each other; shared logic belongs in core/ or db/.',
      from: { path: '^src/api/([^/]+)\\.js$' },
      to: { path: '^src/api/', pathNot: '^src/api/$1\\.js$' },
    },
    {
      name: 'db-not-up',
      severity: 'error',
      from: { path: '^src/db/' },
      to: { path: '^src/(api|auth|jobs|adapters)/|^src/(index|routes)\\.js$' },
    },
    {
      name: 'jobs-not-api',
      severity: 'error',
      from: { path: '^src/jobs/' },
      to: { path: '^src/(api|auth)/' },
    },
    {
      name: 'adapters-alone',
      severity: 'error',
      from: { path: '^src/adapters/' },
      to: { path: '^src/(api|db|jobs|auth)/' },
    },
    {
      name: 'nothing-imports-entry',
      severity: 'error',
      from: { pathNot: '^src/index\\.js$' },
      to: { path: '^src/(index|routes)\\.js$' },
      comment: 'routes.js may only be imported by index.js',
    },
    {
      name: 'front-end-not-worker',
      severity: 'error',
      from: { path: '^public/' },
      to: { path: '^src/' },
    },
    {
      name: 'charts-ui-leaf',
      severity: 'error',
      from: { path: '^public/js/(charts|ui)/' },
      to: { path: '^public/js/(views|api|store|main|app)' },
    },
  ],
  options: { doNotFollow: { path: 'node_modules' }, moduleSystems: ['es6'] },
};
