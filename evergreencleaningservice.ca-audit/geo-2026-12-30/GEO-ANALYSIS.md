# GEO Analysis: www.evergreencleaningservice.ca

Tested 2026-12-30 · Recheck 2027-01-29 · Previous: `../GEO-ANALYSIS.md` (2026-11-06)

All 67 sitemap URLs were fetched live. No assistant scraper, Search Console or Bing access was available, so nothing here measures actual AI citations. Google's position is that optimizing for AI search is still SEO; this report follows it.

## 1. GEO readiness: 72 / 100 (was 70)

A checklist heuristic with judged scores, not a predicted citation rate.

| Dimension | Weight | Nov | Now | Why |
|---|---|---|---|---|
| Citability | 25% | 74 | 80 | Six more guides; question-led service headings; no real price or company figures yet |
| Structure | 20% | 82 | 84 | One H1 on every page; tables on most new guides |
| Multi-modal | 15% | 50 | 52 | More images; no video on any page |
| Authority and brand | 20% | 48 | 45 | Nobody named; off-site listings conflict on phone and address |
| Technical access | 20% | 90 | 94 | Every tested crawler receives the full page; old URLs redirect |

## 2. Platform readiness (qualitative, not measured)

| Platform | Readiness | Main limit |
|---|---|---|
| Google AI Overviews | Moderate | Depends on ranking; the cost query is won by pages with real numbers |
| Google AI Mode | Moderate | Good fresh guides, weak entity authority |
| ChatGPT search | Low to moderate | Few independent mentions |
| Perplexity | Low to moderate | Same; no community discussion found |
| Bing Copilot | Unverified | Confirm Bing Webmaster Tools and IndexNow |

## 3. Search & Entity Grounding Check (WebSearch Proxy)

Two search depths were used. Results are non-deterministic and vary by location and session; this is directional evidence, not a ranking.

| Query | Type | Standard search | Extended search | Notable sources | Factual errors |
|---|---|---|---|---|---|
| "Evergreen Office Cleaning" Toronto | Brand | Named by a directory only; domain not cited | Appeared; domain cited | Own site, Facebook, d7leadfinder | Phone conflict: site (416) 803-4880, Facebook (416) 281-4328 |
| evergreencleaningservice.ca | Brand | Not run | Appeared; domain cited | GitHub repo listed first, Facebook, own site | Repeated the repo README's outdated claim that the site "blocks automated access" |
| best office cleaning company in Toronto | Category | No | No | Yelp, listicles, MCA Group, Arelli, Pro-Clean | None about Evergreen |
| office cleaning cost Toronto per month | Category | No | No | MCA Group, Profound, Zusashi, HomeStars | None about Evergreen |
| how to switch office cleaning companies without disruption Toronto | Use-case | No | Homepage listed; the switching guide was not | MCA Group, Impact, Arelli | None observed |
| commercial cleaning walkthrough checklist Toronto office | Use-case | Not run | Two guides cited (quote checklist, office checklist); the walkthrough guide was not | Cleantegra, Profound, Skyrex | None observed |

Three further queries, outside the core six:

- "Evergreen Cleaning Service Toronto 243 Queen St W reviews" (standard): not found.
- "commercial cleaning quote checklist what should be included Canada" (standard): not found.
- "office cleaning company downtown Toronto since 1989 bonded WSIB after hours" (extended): the site came first. The wording mirrors the site's own copy, so it proves indexing, not demand.

**Reading:** the site is indexed and starting to be cited for checklists. It is absent for "best" and "cost", the two buying queries.

## 4. AI crawler access

`robots.txt` allows everything. Tested user agents each received a 200 and the same 184,505-byte homepage. They were spoofed from one machine, so Cloudflare's handling of verified bots still needs a dashboard check.

| Search citability | Status | | Training or grounding | Status |
|---|---|---|---|---|
| Googlebot (Search, AI Overviews, AI Mode) | Allowed; 200 | | GPTBot (OpenAI training) | Allowed; 200 |
| OAI-SearchBot (ChatGPT search) | Allowed; 200 | | ClaudeBot (Anthropic training) | Allowed; 200 |
| Claude-SearchBot (Claude search) | Allowed; 200 | | Google-Extended (Gemini/Vertex) | Allowed; robots only |
| PerplexityBot (Perplexity) | Allowed; 200 | | Applebot-Extended (Apple training signal) | Allowed; robots only |
| Bingbot (Bing, Copilot) | Allowed; 200 | | CCBot (Common Crawl) | Allowed by wildcard; 200 |
| Applebot (Siri, Spotlight, Safari) | Allowed; 200 | | Bytespider (ByteDance) | Allowed by wildcard; 200 |

ChatGPT-User and Claude-User, the user-triggered fetchers tested, also received 200.

## 5. llms.txt and licensing

`/llms.txt` is live (7.7 KB), current and lists the new guides. It carries no weight in the score: Google ignores it and no major provider has confirmed using it. No RSL licence; none needed, since the Content-Signal lines already permit use.

## 6. Off-site entity consistency

| Platform | Name | Facts | Notes |
|---|---|---|---|
| LinkedIn | Current name | Consistent where readable | 6 followers |
| Facebook, id 100063505417254 | Current name | **Phone (416) 281-4328** | The page search engines return; **not** the one in `sameAs` |
| Facebook, 104007224426820 | Former name in URL | Unreadable (login wall) | The page the site links to |
| Yelp | Former name | **130 Broadlands Blvd, North York** | Unclaimed; missing from the 27 Nov listing pack |
| BBB | "Evergreen Cleaning Services" | **130 Broadlands Blvd, (416) 281-4328** | Per the 27 Nov listing pack; still in search |
| startus.cc, northyorkdirect.ca | Former name | **(416) 281-4328** | Still in search |
| looklocally.com | Former name | **Postal code M2K 3C6** | Missing from the listing pack |
| X | Unreadable | Unverified | Profile URL resolves |
| Google Maps | Unreadable | Unverified | Confirm in the profile dashboard |
| GitHub | Domain name | Outdated README claim | **Public repository**, see below |

**Fact contradictions**

- Phone: (416) 803-4880 on the site, (416) 281-4328 on several profiles.
- Address: 243 Queen St W on the site, 130 Broadlands Blvd on several directories.
- Founded: 1989 on the site; a third-party profile says services since 1990.
- Namesake: EvergreenCleaningServices.ca is a different company with a (647) number.

Whether the old number and address belonged to this company is **unconfirmed**. The listing pack asked on 27 November and the answer is not in the repository.

**Public repository.** This repo is readable by anyone and ranks for the domain. It exposes the DNS zone export, competitor and backlink research, client questions and these audits. A pattern search of current files found no secret keys; git history was not scanned. Making it private is the clean fix. Correct README "Known gaps" item 1 as well: the live site no longer blocks automated access.

Not verified: Wikidata (rate-limited), Reddit, YouTube.

## 7. Passage-level citability

Paragraphs of 40–170 words are a readability heuristic, not a Google rule.

| Page | Words in main | Paragraphs in range | Assessment |
|---|---|---|---|
| /office-cleaning-cost-toronto-guide/ | 2,075 | 26 | Strong structure, but every dollar figure is labelled hypothetical |
| /switch-office-cleaning-companies/ | 1,640 | 24 | Strong |
| /commercial-cleaning-walkthrough-checklist/ | 1,956 | 19 | Strong; 3 tables |
| /how-often-should-an-office-be-cleaned/ | 2,019 | 17 | Strong; question headings |
| /what-to-ask-about-green-office-cleaning/ | 1,602 | 17 | Strong |
| /office-cleaning/ | 1,731 | 6 | Opens with schedule and process; the definition comes under the second H2 |
| /about-us/ | 628 | 1 | Good fact list; no people |
| /reviews/ | 407 | 1 | Seven reviews and no introductory sentence |

Six older posts have not changed since 2020–2023: dusting, home office, fridge, relocation, office layout and break rooms.

## 8. Server-side rendering

Pass. Body text, headings and JSON-LD are in the raw HTML of all 67 pages. No `nosnippet` or `noindex` was found on any of them.

## 9. Top 5 changes

1. **Fix the conflicting listings.** Confirm the old number and address, then correct Facebook, Yelp, BBB and the directories. *Client + off-site.*
2. **Make the GitHub repository private** and correct the README. *Owner; minutes.* Check first that deploys and integrations still have access.
3. **Publish real price bands** in the cost guide, by office size and frequency. Competitors that do are the ones cited. *Client data.*
4. **Name a person.** Add the owner or account executive to `src/data/people.ts`, then credit them on the guides. The code is ready; the list is empty. *Client data.*
5. **Earn independent mentions.** Collect Google reviews, claim Yelp and HomeStars, and approach the editorial "best office cleaning" lists. Pay for no placements. *Off-site.*

## 10. Schema

- **Fix:** point Facebook `sameAs` in `src/data/site.ts` at the surviving page, once the client picks it.
- **Add when facts exist:** `Person` as `founder` or `employee` and as guide author.
- **Replace:** `logo` and `image` both use the same banner; supply a square logo and a real photo.
- **Keep:** `LocalBusiness`, `BlogPosting`, `BreadcrumbList`, `FAQPage`. Do not add self-serving `aggregateRating`.

## 11. Passages to rewrite

1. **Cost guide, opening.** Needs client figures: "Most Toronto offices of [size] cleaned [frequency] pay Evergreen $[X]–$[Y] a month before HST, based on [year] proposals."
2. **/office-cleaning/, opening.** Lead with the definition: "Office cleaning is the scheduled cleaning of a workplace's desks, kitchens, washrooms and floors. Evergreen provides it nightly, a few evenings a week or weekly across Toronto and the GTA."
3. **/reviews/, opening.** "These are Google reviews from Evergreen Office Cleaning clients in Toronto and the GTA, including property managers and offices."
