// How to hand one count to PostHog: https://posthog.com/docs/api/capture. To use another service, write a file like this one and import it in stats.ts instead.
export interface Count { name: string; props: Record<string, string | number | boolean>; /** Random, made when the page opened and gone when it closes. */ visit: string; at: Date; site: string; page: string; from: string }
export const WHO = 'PostHog';
export const pack = (url: string, key: string, c: Count): [string, unknown] => [`${url.replace(/\/+$/, '')}/i/v0/e/`, {
  api_key: key, event: c.name === 'page' ? '$pageview' : c.name, distinct_id: c.visit, timestamp: c.at.toISOString(),
  // No profile of anybody, and no looking up where an address is.
  properties: { ...c.props, $process_person_profile: false, $geoip_disable: true, $session_id: c.visit, $current_url: c.site + c.page, $pathname: c.page, $host: c.site.replace(/^https?:\/\//, ''), ...(c.from && { $referring_domain: c.from }) },
}];
