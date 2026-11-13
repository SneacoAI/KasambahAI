# Sources and verification notes

Planning research date: 2026-10-08, Asia/Manila. Recheck provider documentation and legal sources at implementation; this is not a permanent certification of APIs, prices, or legal rules.

## Client reference and scope authority

The user-provided [six-screen visualization](reference/client-app-visualization.png) was inspected directly. [REFERENCE_ANALYSIS.md](REFERENCE_ANALYSIS.md) maps all visible features and separates interpretation from observation. Names, portraits, dates, amounts and inconsistent sample counts are not verified client records. The latest user request brings basic expenses/pantry/Kids into Phase 1; earlier assistant exclusions are superseded.

## Mobile-platform references checked in the preceding discussion

- [React Native setup guidance](https://reactnative.dev/docs/environment-setup)
- [Expo store submission](https://docs.expo.dev/deploy/submit-to-app-stores/)
- [Expo camera](https://docs.expo.dev/versions/latest/sdk/camera/)
- [Expo notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)
- [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/)

These support the latest native-platform recommendation, which remains pending selection. Original PWA links below are an alternative reference, not a finalized architecture. Reverify versions before implementation.

## Technical references consulted

| Source | Use in this plan |
| --- | --- |
| [Next.js PWA guide](https://nextjs.org/docs/app/guides/progressive-web-apps) | PWA architecture and device validation considerations |
| [MDN Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API) | Service-worker subscriptions, permission and asynchronous delivery behavior |
| [Supabase phone sign-in](https://supabase.com/docs/guides/auth/phone-login) | OTP authentication and SMS-provider dependency |
| [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) | Household isolation and direct Data API access controls |
| [Supabase Storage buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals) | Private media and authorized/signed access |
| [Supabase Queues](https://supabase.com/docs/guides/queues) | Candidate durable job mechanism for future AI |
| [Supabase changelog](https://supabase.com/changelog.md) | Current deprecation/breaking-change scan before selecting integration patterns |

The changelog scan identified recent framework-adapter deprecations and database/platform changes. No affected dependency, custom extension, or legacy integration exists in this empty repository. Avoid copying old middleware/SSR setup; recheck the applicable current guide during scaffolding. No package versions are frozen by this document.

## Legal references consulted for future verification boundaries

- [RA 10361, Domestic Workers Act](https://lawphil.net/statutes/repacts/ra2013/ra_10361_2013.html): source to review for the payroll module. This plan intentionally does not encode rates, thresholds, or entitlement calculations.
- [RA 10173, National Privacy Commission copy](https://privacy.gov.ph/data-privacy-act/): source for a proper privacy assessment; a consent screen alone is not treated as proof of compliance.

## Official starting points for Phase 4 research

The following are research entry points, not verified current contribution tables or wage orders:

- [SSS](https://www.sss.gov.ph/)
- [PhilHealth](https://www.philhealth.gov.ph/)
- [Pag-IBIG Fund](https://www.pagibigfund.gov.ph/)
- [National Wages and Productivity Commission](https://nwpc.dole.gov.ph/)
- [Department of Labor and Employment](https://www.dole.gov.ph/)

Before payroll use, capture the exact applicable publication URL/document, coverage, effective dates, retrieved date, reviewer, tested examples, and rule version. Do not use search snippets or model memory as the calculation source.

## Source-of-truth order for this repository

Current explicit user directions, followed by the scoped product specification and recorded decisions, determine product intent. Official current provider documentation determines API usage. Reviewed applicable official rules determine payroll inputs. Pasted competitor/assistant proposals are background, not authority.
