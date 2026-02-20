// Use type safe message keys with `next-intl`
type Messages = typeof import('./lang/en.json')
declare interface IntlMessages extends Messages {}
