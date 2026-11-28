declare const __MOCK_MODE__: boolean | undefined

export const MOCK_MODE = typeof __MOCK_MODE__ === 'boolean' ? __MOCK_MODE__ : false
