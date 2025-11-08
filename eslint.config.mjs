import nextConfig from 'eslint-config-next';

const config = [
  {
    ignores: ['node_modules', '.next', 'dist', 'coverage'],
  },
  ...nextConfig,
  {
    rules: {
      'react/jsx-key': 'off',
    },
  },
];

export default config;
