// Architecture boundaries for the monorepo. Layer rules for apps/api
// (controller -> service -> repository, domain without framework imports)
// are added together with the first business modules.

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular imports hide coupling and break module init order.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      comment: 'Every import must resolve to a file or an installed package.',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'apps-are-independent',
      severity: 'error',
      comment:
        'api and web never import each other; shared contracts live in packages/.',
      from: { path: '^apps/([^/]+)/' },
      to: { path: '^apps/([^/]+)/', pathNot: '^apps/$1/' },
    },
    {
      name: 'no-test-code-in-production',
      severity: 'error',
      comment: 'Production sources must not import tests or test helpers.',
      from: { path: '^apps/[^/]+/src/', pathNot: '\\.spec\\.tsx?$' },
      to: { path: '(^apps/[^/]+/test/|\\.spec\\.tsx?$|/src/test/)' },
    },
    {
      name: 'not-to-dev-dep',
      severity: 'error',
      comment: 'Production sources must not depend on devDependencies.',
      from: {
        path: '^apps/api/src/',
        pathNot: '\\.spec\\.ts$',
      },
      to: { dependencyTypes: ['npm-dev'], dependencyTypesNot: ['type-only'] },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(dist|coverage|node_modules)/' },
    tsPreCompilationDeps: true,
    combinedDependencies: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.d.ts'],
    },
  },
};
