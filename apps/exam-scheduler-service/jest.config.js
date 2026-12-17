const path = require('path');
/** @type {import('jest').Config} */
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': ['ts-jest', { tsconfig: '<rootDir>/../tsconfig.json' }],
  },
  moduleNameMapper: {
    '^@exam/contracts$': path.join(__dirname, '../../../packages/contracts/dist/index.js'),
    '^@exam/service-kit$': path.join(__dirname, '../../../packages/service-kit/dist/index.js'),
  },
  testEnvironment: 'node',
};
