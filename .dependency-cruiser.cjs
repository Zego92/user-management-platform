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
      to: { path: '(^apps/[^/]+/tests/|\\.spec\\.tsx?$|/src/test/)' },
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
    {
      name: 'controllers-use-services',
      severity: 'error',
      comment:
        'Controllers talk to services; data access stays behind repositories.',
      from: { path: '\\.controller\\.ts$', pathNot: '/health/' },
      to: {
        path: '(\\.repository\\.ts$|/database/prisma\\.service\\.ts$)',
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'prisma-client-only-in-data-access',
      severity: 'error',
      comment:
        'Only repositories and the database module touch the Prisma client at runtime.',
      from: {
        path: '^apps/api/src/',
        pathNot:
          '(\\.repository\\.ts$|/database/|/generated/|/health/|\\.spec\\.ts$)',
      },
      to: {
        path: '/generated/prisma/client',
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'repositories-do-not-call-up',
      severity: 'error',
      comment: 'Repositories never depend on services or controllers.',
      from: { path: '\\.repository\\.ts$' },
      to: {
        path: '(\\.service\\.ts$|\\.controller\\.ts$)',
        pathNot: '/database/',
      },
    },
    {
      name: 'services-are-transport-agnostic',
      severity: 'error',
      comment: 'Services know nothing about HTTP or controllers.',
      from: { path: '\\.service\\.ts$' },
      to: {
        path: '(\\.controller\\.ts$|node_modules/(express|@types/express)/)',
      },
    },
    {
      name: 'domain-errors-are-framework-free',
      severity: 'error',
      comment: 'Domain errors depend on nothing but the base DomainError.',
      from: { path: '(\\.errors\\.ts$|/common/errors/domain-error\\.ts$)' },
      to: { path: 'node_modules' },
    },
  ],
  options: {
    doNotFollow: { path: '(node_modules|/generated/)' },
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
