import pkg from '../package.json' with { type: 'json' }

// npm requires a patch number. Keep it visible only when nonzero.
export const appVersion = pkg.version.replace(/^(\d+\.\d+)\.0$/, '$1')
