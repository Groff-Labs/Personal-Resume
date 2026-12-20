# CV site — ops notes for future Claude sessions

> **If you have arrived here from the repository, you want
> [`README.md`](README.md) instead.**
>
> This file is operational memory, addressed to whoever works on this repo
> next, which is usually an AI coding session. It is deliberately long and
> deliberately blunt: it records the traps that have each cost a debugging
> cycle, the decisions that were made and why, and the things that look like
> bugs but are not. Where it describes something going wrong, the fix is in the
> same paragraph.
>
> It is checked in because a trap nobody wrote down gets hit again, and because
> a repository that claims infrastructure-as-code should be readable all the way
> down. [`BACKLOG.md`](BACKLOG.md) holds parked work and decided-against items;
> [`CONTEXT.md`](CONTEXT.md) holds the vocabulary.

Static personal CV at **michaelgroff.info**. Shipped April 2026; mature
and low-touch. Most future sessions here will be small content updates
(new role, new cert, copy edit) — not architecture work. The big
WordPress → Next.js refactor and apex-migration work is already done.

---

## Repo map for updates

| To change | Edit |
|---|---|
| New job / promotion | `frontend/lib/data/jobs.ts` + `resume.md` |
| New certification | `frontend/lib/data/certifications.ts` + `resume.md` |
| Skills | `frontend/lib/data/skills.ts` |
| Bio / About copy | `frontend/components/AboutMe.tsx` (the two intro paragraphs only) |
| "Off the clock" facts, CliftonStrengths | `frontend/lib/data/about.ts` — the page renders every fact, the assistant sees only `inCorpus: true` |
| "About this site" copy and trade-offs | `frontend/lib/data/project.ts` |
| Hero tagline / title | `frontend/components/Hero.tsx` |
| Availability status pill (the "open to…" signal under the headshot) | `frontend/lib/data/status.ts` — flip `ACTIVE_STATUS_ID` to a preset id (`open-to-roles`, `open-conversations`, `open-consulting`, `settled`); add a preset by copying an entry. `Hero.tsx` renders the active one; tone drives color + ping |
| Contact info (phone / email / socials) | `frontend/components/Footer.tsx` **+** `frontend/public/michael-groff.vcf` **+** `resume.md` (all three hold canonical copies) |
| New headshot | Replace `frontend/public/images/profile/michael-groff.jpg` → prebuild regenerates `.webp` |
| Resume bullets / layout | `resume.md` — PDF regenerates on next build |
| What the chat assistant knows | `knowledge/*.md` — plain markdown, no code change needed. A new *file* needs one line in `infrastructure/lambda/chat/knowledge.ts` |
| Query synonyms (dogs -> husky, k8s -> kubernetes) | `ALIASES` in `infrastructure/lambda/chat/corpus.ts` |
| Chat behaviour / tone / refusals | `infrastructure/lambda/chat/prompt.ts` |
| Chat caps and model | `infrastructure/cdk.json` context (`chatModelId`, `chatDailyUsdCap`, `chatIpTurnsPerHour`, …) |

Parked work and decided-against items live in `BACKLOG.md`. The repo's
vocabulary is `CONTEXT.md` — use the names in it rather than inventing
synonyms. `./scripts/check.sh` is the one command that proves the tree is
green.

`resume.md` is the source of truth for the downloadable PDF (auto-built
by `npm run resume`, which runs as a `prebuild` hook).

**Role change applied 2 Oct 2026.** The AllCloud role became *Sr. Solutions
Architect / Manager of Platform Solutions Architects*, effective Oct 2026.
The real title differed from the one staged here in Sep 2026 ("Sr. Cloud
Solutions Architect / Team Lead"), so don't trust a staged future title:
confirm it with the user when it lands.

Two conventions set at the same time, both worth keeping:

- **Duties and ongoing initiatives live on the current role; completed
  achievements stay with the role that earned them.** The Jul–Oct 2026 Team
  Lead entry kept its three closed-out metric bullets (quota attainment,
  pipeline-hygiene audit, time-to-engagement) and gave up its duty bullets
  plus the two initiatives still in flight as of Oct 2026 (the internal AI
  tooling library, and the AWS One OLA certification submitted Sep 2026 and
  still awaiting an AWS decision). Repeating any of them cost a whole page.
  Metrics move *with* their bullet; don't strand them in a closed role.
- **The resume is a full 3 pages.** Adding a role without trimming pushes it
  to 4, with a stranded `CERTIFICATIONS` heading. After any Experience edit,
  run `npm run resume && pdfinfo frontend/public/resume.pdf | grep Pages`.
  `h2 { break-after: avoid-page }` in `build-resume.mjs` stops a section
  heading being orphaned at a page foot, but it can't invent space.

**LinkedIn is the source of truth for dates and titles.** Sep 2026: the site and
LinkedIn disagreed by a full *year* on Innovative and Vivsoft, and the site was
missing an entire Innovative role. Resolved in LinkedIn's favor. If they ever
diverge again, fix the site — a resume that contradicts a live public profile
(or an employment-verification record) is the expensive kind of wrong.

Two deliberate exceptions, both because the external title reads better than the
internal one: AllCloud roles carry **Sr.** though HR called them "Solutions
Architect II", and Accenture is **Cloud Migration Architect** rather than "Cloud
Tech Architect Delivery Specialist". Innovative uses LinkedIn's exact titles,
because the Mar 2023 step to Sr. is a real promotion worth showing.

**The AllCloud / Vivsoft overlap (May–Dec 2024) is intentional and accurate** —
both roles were genuinely held at once. Don't "fix" it by truncating Vivsoft:
that would contradict both LinkedIn and Vivsoft's employment record.

**AllCloud is one card holding a `roles` array**, not one card per title, so it
reads as growth at a single company. A `Job` sets *either* `roles` (a promotion
path, newest first) *or* `responsibilities` (a single title) — `Experience.tsx`
branches on which is present. The card's `startDate`/`endDate` span the whole
tenure while each role carries its own dates. `Experience.tsx` also expands
`jobs[0]` by default, so the newest role stays open without a hardcoded id.

---

## Deploy model

- **Path-filtered GitHub Actions workflows:**
  - `frontend/**` → `Deploy site`
  - `infrastructure/**` → `Deploy infrastructure`
  - neither fires for README / docs / `resume.md` alone — site workflow
    intentionally also watches `resume.md`? (no — it doesn't; if you
    need a resume-only redeploy, touch any frontend file or dispatch the
    workflow manually)
- **Branch → stage:**
  - `dev` → `dev.michaelgroff.info` (dev bucket, dev distribution)
  - `main` → `michaelgroff.info` (prod bucket, prod distribution)
- **Standard flow:** commit + push `dev` → verify on `dev.michaelgroff.info`
  → `git checkout main && git merge dev --ff-only && git push origin main`.
- **Check `main` is actually an ancestor of `dev` before promoting:**
  `git merge-base --is-ancestor origin/main origin/dev`. It periodically is
  not, and the `--ff-only` promote then fails. See *main and dev drift apart*
  under Dependency management for why and how to repair it.
- **`cv.michaelgroff.info`** is not a CloudFront alias — it's a CloudFlare
  Redirect Rule that 301s to apex. Don't re-add it as a CDK alias.
- **`www.michaelgroff.info`** is NXDOMAIN by choice. If a user ever
  asks to wire it up, same pattern as cv.: add a CloudFlare CNAME + a
  Redirect Rule, don't touch CDK.

---

## Analytics

Two live systems (Plausible and CloudFlare) plus one removed. None was
documented before Aug 2026.

### 1. CloudFlare Web Analytics (visitor counts) — since April 2026

Kept as a cross-check against Plausible, not as the primary. **Expect Plausible
to report higher numbers**, because it's proxied first-party while
`static.cloudflareinsights.com` is itself commonly blocked. A divergence is
the proxy working, not a bug. Safe to retire by clearing
`CLOUDFLARE_ANALYTICS_TOKEN` in both environments once Plausible is trusted.

Beacon injected in `frontend/app/layout.tsx`, gated on
`NEXT_PUBLIC_CLOUDFLARE_ANALYTICS_TOKEN`; empty value disables the tag.

**The token is a GitHub _environment_-scoped variable, not a repo variable** —
`gh variable list` shows nothing, which makes it look unconfigured. It isn't:

```
gh api repos/:owner/:repo/environments/production/variables
gh api repos/:owner/:repo/environments/dev/variables
```

Separate token per stage, so dev traffic doesn't pollute prod numbers. View at
CloudFlare → Analytics & Logs → Web Analytics (two sites listed).

Cookieless and anonymous by design: pageviews, referrers, countries, paths — no
visitor identity. Being a JS beacon, ad blockers suppress it, so it undercounts.

### 2. Plausible Analytics (primary, paid) — since Oct 2026

Script injected in `frontend/app/layout.tsx`, gated on
`NEXT_PUBLIC_PLAUSIBLE_SRC` (empty value disables the tag). Two
environment-scoped GitHub variables, same per-stage pattern as the CloudFlare
token above, so dev traffic doesn't pollute prod numbers:

| Variable | Value |
|---|---|
| `PLAUSIBLE_SRC` | `/js/pa-XXXXX.js` — first-party, proxied |
| `PLAUSIBLE_DOMAIN` | `michaelgroff.info` / `dev.michaelgroff.info` |

**The script filename is per-site.** Plausible issues `/js/pa-XXXXX.js` rather
than a fixed `script.js`, which is why the URL is a variable instead of a
constant, and why the CloudFront behaviour is a `/js/*` wildcard.

**The per-site script does NOT auto-start, and this is silent.** Its bootstrap
is `window.plausible = window.plausible || {}; plausible.o && S(plausible.o)`,
so unless `window.plausible.o` already exists when it loads, it defines `init`
and tracks nothing: no console warning, no failed request, just an empty
dashboard that reads as "no traffic yet". `layout.tsx` therefore emits an
inline config script in `<head>` ahead of it. **Don't remove it**, and don't
assume a 200 on the script means tracking works.

**It also reads no `data-*` attributes at all** (verified by reading the
delivered file, not the docs: `grep -c 'data-' pa-XXXXX.js` is 0). The domain
is baked in and cannot be overridden, because the script applies it last:
`Object.assign(defaults, opts, { domain })`. `data-domain` is still emitted
when `PLAUSIBLE_DOMAIN` is set, purely so the classic `script.js` snippet keeps
working if you ever switch back; the per-site script ignores it.

**The default endpoint is absolute** (`https://plausible.io/api/event`), so a
proxied *script* still sends its *events* third-party unless you override it.
`layout.tsx` derives the endpoint from `PLAUSIBLE_SRC`: a relative src gets
`/api/event`, an absolute one gets the plausible.io URL. Proxying the script
alone leaves the measurement blockable and defeats the point.

**It is proxied first-party through CloudFront** — the `/js/*` and `/api/event`
behaviours in `cv-website-stack.ts`. Two reasons, both load-bearing:

1. `plausible.io` sits on common blocklists; a first-party path does not.
   Recovering those blocked measurements is the entire point of the proxy.
2. Plausible needs the real visitor IP in `X-Forwarded-For` or its bot filter
   **drops the event silently** — no error, no data, nothing in the dashboard.
   CloudFront appends the viewer IP on every custom-origin request, so this
   works with no extra configuration. Don't restructure the origin request
   policy in a way that disturbs it.

Proxying also makes the event POST same-origin, so there's no CORS preflight.
Cookies and query strings are deliberately not forwarded (Plausible is
cookieless and this is a third-party origin); `User-Agent` is allow-listed
because Plausible derives the visitor id from its raw value, and
`Content-Type` because the script POSTs JSON.

**Debugging trap:** `errorResponses` is distribution-wide, so a 404 from
plausible.io (usually a mistyped script filename) comes back as this site's
`/404.html`. If `curl -I https://michaelgroff.info/js/pa-XXXXX.js` returns
HTML, the filename is wrong — CloudFront is not broken.

Plausible discards events for domains not registered in the account, so the
dev stage can verify the plumbing (200 on the script, 202 on the event) even
without a registered dev site.

### 3. Company-level visitor identification — TRIED AND REMOVED (Aug 2026)

**Don't rebuild this.** A full Glue + Athena pipeline over the CloudFront
access logs (joined to the free IPinfo Lite IP→org database) was built,
deployed to dev *and* prod, and measured against 90 days of real traffic. It
worked flawlessly and produced nothing useful. It was removed in the same
session. The evidence, so nobody spends the day again:

- **93.8% of IPv4 visitor IPs resolved** to an organization — the join,
  CIDR math and enrichment were all correct. The problem was never accuracy.
- **~100% of resolved orgs were hosting/cloud infrastructure, not employers.**
  Top orgs by page views were `vdsina.ru` (5,858), Tencent across 8 regions,
  `dmzhost.co`, Leaseweb, Contabo, FranTech, ColoCrossing. By distinct IPs:
  Amazon 3,076, Tencent 587, Google 335. **Zero real corporate visitors** in
  64,085 filtered page views.
- **Three noise filters were tested and all failed**: expanded ASN exclusion
  lists, `as_name`/`as_domain` keyword matching, and requiring asset fetches
  (`_next/static`, css/js/woff). Modern scanners render pages fully, so they
  fetch assets and pass browser heuristics.

Two root causes, neither fixable by tuning:

1. **CloudFront logs everything; CloudFlare doesn't.** The ~87 daily uniques
   CloudFlare reports are already bot-filtered. Raw CloudFront logs are
   dominated by internet-wide scanning.
2. **Real humans carry no employer signal.** They arrive on residential,
   mobile and IPv6 addresses. A recruiter reading this CV from home resolves
   to Comcast, not their firm. IPv6 can't be resolved at all — Athena has no
   `IPPREFIX` type (`CAST(... AS IPPREFIX)` fails), and 6% of prod visitor
   IPs were IPv6.

If the "which companies read my CV" question ever comes back, reverse-IP is
not the answer — person-level identity-graph tools (RB2B ~$79/mo and
similar) are, because they resolve residential IPs. That reopens both the
cost and a privacy-policy obligation (person-level data is personal data
under GDPR/CCPA; this site has no privacy policy today).

Traces left behind, all harmless and deliberately kept:

- The landing zone's kill-switch SCP was split so `glue:*` is no longer
  blanket denied: a statement scoped to billable compute denies
  jobs/crawlers/dev-endpoints while the free Data Catalog is allowed. Better hygiene than the old blanket rule;
  revert only if you want Glue fully closed again.
- The log bucket's expiry rule is prefix-scoped to `cloudfront-logs/` rather
  than bucket-wide.

## The chat assistant (`/api/chat`)

Added Oct 2026. An agentic Bedrock loop answering questions about the CV, at
`/api/chat` on the same CloudFront distribution. Frontend `Chat.tsx`, backend
`infrastructure/lib/chat-api.ts` + `infrastructure/lambda/chat/`.

**Two independent kill switches.** `chatModelId: ""` in `cdk.json` context tears
the backend down entirely (the construct becomes a no-op, so a fork without the
SCP carve-out can still deploy the site). The environment variable
`CHAT_ENABLED`, unset, hides the whole section from the built HTML — no `#chat`
element, no nav entry, no reference to `/api/chat`. They are deliberately
separate: the UI can ship to dev before the backend, or the backend can be
removed without a site rebuild.

**The assistant is live on prod only, as of 19 Oct 2026.** The `dev`
environment variable was deleted once the feature was finished being tested, so
dev builds the site without the section at all. Re-enable by recreating
`CHAT_ENABLED` on the `dev` environment with any truthy value and redeploying
(`gh workflow run "Deploy site" --ref dev -f stage=dev` — a variable change
triggers nothing by itself). The dev *backend* is deliberately still deployed:
`chatModelId` in `cdk.json` is a single stage-independent value, so emptying it
would tear down prod too, and an idle Lambda, on-demand table and guardrail
cost nothing at rest.

**The client-side switch failed open until 19 Oct 2026, and the fix is worth
keeping.** `showChat` was `(env ?? "") !== ""`, so any non-empty value enabled
the feature — including `CHAT_ENABLED=0`, which is exactly what someone would
set to turn it off. Combined with GitHub refusing empty values, the documented
"empty disables" state was unreachable. `chatEnabled()` in
`frontend/lib/data/chat.ts` now treats `0`/`false`/`off`/`no` as off as well as
unset, and it is a pure exported function so
`infrastructure/test/kill-switch.test.ts` can assert it without environment
gymnastics. A kill switch that only works when set to the one value nobody
guesses is not a kill switch.

**`CHAT_ENABLED` is environment-scoped, so promoting the code does not turn the
assistant on.** Oct 2026: `main` deployed green, `cv-chat-api-prod` and its table
and guardrail all existed, and the apex still served no chat section, because the
variable was set on `dev` only. Nothing fails and nothing warns. Live as of
18 Oct 2026, both stages. The check that actually answers the question:

```
curl -s https://michaelgroff.info/ | grep -c 'id="chat"'    # 1 = rendered, 0 = hidden
gh api repos/:owner/:repo/environments/production/variables -q '.variables[].name'
```

A manual site redeploy needs an explicit stage, because `workflow_dispatch`
declares the input required: pass `-f stage=prod` to `gh workflow run
"Deploy site" --ref main`, or the API returns `HTTP 422: Required input 'stage'
not provided`.

### The SCP carve-out the function depends on

LZA's `DenyLambdaWithoutVPC` was narrowed (grofflabs-lza#15) from
`Resource: "*"` to `NotResource: ["arn:aws:lambda:*:*:function:cv-chat-*"]`. So:

- **The function name prefix `cv-chat-` is load-bearing.** Rename it and the
  deploy is denied.
- **CDK custom-resource Lambdas are still denied**, because their generated
  names do not match. Never use `logRetention` (pass an explicit `LogGroup`),
  `autoDeleteObjects`, or `BucketDeployment`. A jest assertion fails the build
  if any `Custom::` resource appears, turning a deploy-time denial into a
  synth-time failure.

To check whether the carve-out is live **without creating anything**, exploit
the fact that AWS authorises before validating parameters — a deliberately bogus
role ARN distinguishes the two outcomes:

```
# matches the carve-out -> InvalidParameterValueException (SCP allowed it)
aws lambda create-function --function-name cv-chat-probe --runtime nodejs22.x \
  --handler index.handler --role arn:aws:iam::ACCT:role/does-not-exist \
  --zip-file fileb:///tmp/probe.zip --region us-east-1

# does not match -> AccessDeniedException ... explicit deny in a service control policy
aws lambda create-function --function-name zz-probe ...   # same args otherwise
```

### The network perimeter exempts the role by name, not by tag

Until Dec 2026 the execution role, the counters table and the log group each
carried a perimeter-exemption tag from the landing zone's reserved `LZA:*`
namespace. They no longer do (grofflabs-lza#30):

- **The execution role name `cv-chat-exec-<stage>` is load-bearing.** The SCP
  network perimeter, which denies every action on every resource from an
  untrusted network, exempts `cv-chat-exec-*` by role name. So does the
  Root-attached RCP covering the same perimeter, whose action list includes
  `dynamodb:*` and `logs:*`; because it exempts the calling principal, the
  table and the log group need nothing of their own. Rename the role and the
  Lambda `AccessDeniedException`s on its first Bedrock call or `UpdateItem`:
  at runtime, not at deploy. The name lives in `lib/lza.ts`
  (`chatExecRoleName`), and a test asserts it as a literal.
- **Never set an `LZA:*` tag from this repo.** A landing-zone SCP denies every
  principal except the landing zone's admins from setting or removing a tag
  whose key starts with `LZA:`, and once the account is re-bootstrapped (see
  *The CDK bootstrap*) the exec-role boundary denies it too. A test walks every resource in every stack and fails on one.

### `reservedConcurrentExecutions` cannot be set here

This account's Lambda concurrency quota is **10**, not the default 1000, and AWS
requires 10 to remain *unreserved*. Any reservation fails with *"decreases
account's UnreservedConcurrentExecution below its minimum value of [10]"*.

The quota is the cap instead. The pool is shared with ~15 `AWSAccelerator-*`
custom-resource Lambdas, which are idle outside pipeline runs, so a chat flood
concurrent with an LZA deployment could throttle LZA's custom resources and
vice versa. Acceptable at this traffic.

**If the quota is ever raised, the implicit flood cap disappears** and
`reservedConcurrentExecutions` must be set explicitly.

### `x-amz-content-sha256`: required from the viewer, forbidden in the policy

A POST through a Lambda Function URL with OAC needs the viewer to send the
SHA-256 of the request body in `x-amz-content-sha256`; Lambda rejects unsigned
payloads. `Chat.tsx` computes it with `crypto.subtle`.

**But the header must not be named in the origin request policy.** CloudFront
rejects it outright — *"The parameter Headers contains x-amz-content-sha256
that is not allowed"* — because it manages the header itself. Listing it is a
hard deploy failure, not a harmless redundancy. The first attempt rolled back on
exactly this.

Validate a header allow-list in seconds instead of a ten-minute deploy cycle by
creating a throwaway policy against the API:

```
aws cloudfront create-origin-request-policy --origin-request-policy-config '{...}'
# then delete it
```

Also: `aws:PrincipalARN`-style managed policies are wrong here.
`ALL_VIEWER_EXCEPT_HOST_HEADER` forwards `Authorization`, which collides with
the OAC signature. Use a custom allow-list: `content-type` plus
`cloudfront-viewer-address` (CloudFront generates the latter itself and
overwrites any viewer value, so it is the one client IP that cannot be spoofed —
it is what the rate limiter keys on).

### The 403-cached-as-404 trap

`errorResponses` is distribution-wide, so a 403 from the chat origin is
rewritten to the site's HTML `/404.html`. An OAC signature failure returns 403.
That mapping's TTL is therefore set to **zero**, because at the previous 5
minutes a wrong payload hash kept returning HTML after the client was fixed, so
the fix looked like it had not worked.

Diagnostic: **if `curl /api/chat` returns HTML with `x-cache: Error from
cloudfront`, the payload hash is wrong or OAC is misconfigured, and the Lambda
was never invoked.** The handler therefore never returns 403 or 404 — rate
limits are 429, budget exhaustion is a 200 carrying an error event.

### Guardrails are applied explicitly, not inline — and that is deliberate

`ApplyGuardrail` is called twice per turn (`INPUT` before any model call,
`OUTPUT` on the final answer) rather than passing `guardrailConfig` to
`Converse`. AWS documents that with tool use, an inline guardrail does **not**
evaluate tool results, tool definitions, or model-generated tool arguments —
incomplete coverage, while re-scanning the system prompt and growing history on
every hop: up to 8 chargeable evaluations per turn instead of 2.

Input-first also means abusive traffic costs one guardrail text unit and
**zero model tokens**. Verified: salary and prompt-injection probes return
`in=0 out=0`.

The trade-off, recorded honestly: the guardrail is not structurally
unskippable. The IAM pattern that makes it so (deny `bedrock:InvokeModel` unless
`bedrock:GuardrailIdentifier` matches) requires inline `guardrailConfig` on
every call, which is the cost being avoided. Mitigated by a single code path and
a test asserting it is called.

**PII direction matters more than it looks.** Secrets (`SSN`,
`CREDIT_DEBIT_CARD_NUMBER`, `PASSWORD`, `AWS_ACCESS_KEY`, `AWS_SECRET_KEY`)
`BLOCK` both ways. But `EMAIL`/`PHONE`/`ADDRESS` are **input-only ANONYMIZE**:
filtering them on output would redact the contact handoff, which is the one
answer the assistant exists to give. Get this backwards and the bot says
"contact him at {EMAIL}" and nothing fails loudly.

**Entity filtering is not free, which an earlier note here got wrong.** The
price list carries two sensitive-information SKUs,
`SensitiveInformationPolicyFreeUnitsConsumed` at $0 and `...PaidUnitsConsumed`
at $0.10/1K, and a live `ApplyGuardrail` against this guardrail reports
`sensitiveInformationPolicyUnits: 1` with `sensitiveInformationPolicyFreeUnits:
0` on both INPUT and OUTPUT. AWS documents neither which counter maps to which
SKU nor what makes a unit free, so `limits.ts` bills it at the paid rate: if it
turns out to be free the cap just trips marginally early, whereas the reverse
error means the cap is not where it claims to be. Keep the entities regardless;
$0.0002 a turn is not a reason to redact nothing.

**Guardrail versioning uses a config hash.** A CFN-created guardrail is `DRAFT`,
and inference against `DRAFT` throws `ValidationException` during updates — but a
naive `CfnGuardrailVersion` pins v1 forever and policy edits never take effect.
The version resource's *logical id* carries a hash of the policy config, so an
edit creates the new version before retiring the old one, with no manual step
and no window where the referenced version is missing.

### Observability: what sees what

Three systems watch this site and none of them overlaps the others, so a
question about "metrics" has to start with which one would know.

| Signal | Where | Notes |
|---|---|---|
| Pageviews, referrers, countries | Plausible (primary), CloudFlare (cross-check) | Cookieless. Plausible is proxied first-party, so it is not blocked |
| Chat funnel: opened, asked, answered, errored | Plausible custom events | Added Oct 2026. `frontend/lib/trackChat.ts` |
| Per-turn detail: tools called, cost, unknown terms | CloudWatch Logs, `/aws/lambda/cv-chat-api-<stage>` | Structured JSON, three-month retention on prod |
| Lambda health: invocations, errors, duration, throttles | CloudWatch metrics | Free and automatic. **No alarms exist** |
| Rate limits and daily spend | DynamoDB `cv-chat-counters-<stage>` | TTL'd, so transient by design |

**CloudWatch cannot see the funnel and Plausible cannot see the turn.** A visitor
who opens the widget and closes it never reaches the Lambda, so CloudWatch has
no record of them; the tools a turn called never reach the browser, so Plausible
has no record of that. Both are needed, and that is why the chat fires events
rather than relying on the logs it already writes.

**Custom events need the queue shim in `layout.tsx`, not a plain object.**
Verified by reading the delivered script: after init it does
`window.plausible=m` and drains `window.plausible.q`. An init that assigns
`{o:{...}}` leaves no `.q`, so any event fired before the script loads throws on
a non-function and is lost. The shim is callable, keeps `.o` for the bootstrap
to find, and buffers until the real function replaces it.

**Event names only, never content.** No question text, no answer text. `props`
carry bounded enumerations: the error code, the turn number, the hop count. A
question is visitor-entered free text and this site has no privacy policy.

**Sentry was considered and is not used.** The gap it would fill is client-side
JavaScript errors, which today are invisible: `ChatPanel` catches a failed fetch
and tells the visitor, and reports nowhere. That gap is real but small, because
the chat is the only interactive JavaScript that can fail and its failure is
already visible to the person it happened to. Against it: a second analytics
bundle on a site that scores 97-99 on PageSpeed, for a signal the
`Chat: error` event now approximates at zero cost. The backend case is weaker
still, since Lambda exceptions already land in CloudWatch as structured JSON.
Revisit if the site ever grows interactive features beyond the chat.

**Alarms exist on prod only**, wired to an SNS topic with an email
subscription: `Errors >= 1`, `Throttles >= 1` and `Invocations >= 300`/hour. Dev
has none, deliberately, because dev exists to be broken while testing.

Two things about them that are easy to undo by accident:

- **`treatMissingData` must stay `NOT_BREACHING`.** At this traffic most
  five-minute windows have no datapoints, and the default leaves every alarm
  permanently INSUFFICIENT_DATA, which looks exactly like broken monitoring.
- **The SNS topic must NOT carry a tag from the reserved namespace.** SNS is
  absent from the resource-perimeter RCP's action list, so it needs no
  exemption at all, and a reserved-namespace tag is denied by the
  tag-modification statement (as it is on every other resource here). Equally, keep the landing zone's own resource-name prefix
  out of every alarm and topic name: its SNS and CloudWatch guard statements are
  scoped to that prefix and would make our resources undeletable by our own
  deploy role. Tests assert both.

**The email subscription needs one manual confirmation**, and it is the only
hand step in this repo. AWS sends a link and SNS delivers nothing until it is
followed, so a fresh account, or a re-created topic, means confirming again.

### Retrieval: why confidence is coverage, not score

The corpus is `knowledge/*.md` plus `resume.md` plus the `frontend/lib/data`
modules, searched by IDF-weighted keyword overlap. No embeddings, no vector
store, no Knowledge Base, and that was costed rather than assumed (below).

Two problems were measured and fixed, and the second is the instructive one:

1. **Ubiquitous terms destroyed ranking.** "AWS" appears in nearly every
   passage, so its IDF is ~0 and ranking became arbitrary: `"what has he shipped
   on AWS"` returned a CI/CD *skills* line at 0.36 while `"landing zone"` scored
   1.21. Query terms appearing in more than 25% of passages are now discarded
   outright, and a query left with nothing is reported `tooBroad`, which routes
   the model to the curated `get_highlights` tool.
2. **An absolute score threshold drifts with corpus size.** A 0.55 cutoff was
   calibrated at 146 passages. At 228, every score had moved — "landing zone"
   1.13 → 0.95, "kubernetes" 0.74 → 0.62, while the known-bad case *rose* 0.38 →
   0.41. The cutoff still separated them but the margin had collapsed from 0.36
   to 0.21 and would have kept closing, eventually flagging good answers as weak
   with nothing to indicate anything had changed.

So **confidence is now `coverage`** — the share of the query's IDF mass a passage
matched — which does not move when the corpus grows. The raw score still does
the *ranking*, which is what it is good at. At `MIN_COVERAGE = 0.5`: every
genuine query measured scores 1.00 despite raw scores spanning 0.62–1.15, and the
known-bad case scores 0.40.

**Do not replace coverage with an absolute score threshold again.** If retrieval
needs tuning, tune `UBIQUITOUS_SHARE` or the chunk size in `knowledge.ts`.

3. **An absent query term did not reduce confidence, and that is how the
   assistant came to deny something printed on its own page.** Oct 2026, a
   visitor asked *"does Michael like dogs"* and got *"the CV does not mention
   anything about his preference for dogs"*, while the About section said "two
   Huskies". Two causes, and the second is the instructive one.

   First, the pets were never in the corpus: they were hardcoded in
   `AboutMe.tsx`, and `corpus.ts` reads data modules, not React. Fixed by
   extracting `frontend/lib/data/about.ts` and `project.ts`.

   Second, and worse, retrieval was **confident**. `queryMass` used
   `idf.get(q) ?? 1`, so a term the corpus does not contain scored 1 while a
   merely *rare* present term scored up to 5.5. `dogs` was absent and weighted
   1; `like` occurred in exactly two of 250 passages and weighted 4.83. The
   query was therefore judged almost entirely on "like", matched *"Patterns &
   Practices: How I like to build"*, and scored **0.83**. The model read that,
   found no dogs, and answered correctly. **Retrieval lied to the model.**

   `tools.ts` already had the guard for this — its comment says "one
   rare-but-incidental word can rescue an otherwise broad query and produce a
   confident non-answer" — but the metric feeding it could not fall far enough
   to trip it.

   An absent term is the *strongest* evidence the corpus cannot answer, so it is
   now weighted as `UNKNOWN_TERM_WEIGHT`, what a term appearing in exactly one
   passage is worth. Same query: **0.47**, correctly weak. Every query the gate
   asserts stayed at 1.00. `queryTermWeight` is used for both the numerator and
   the denominator so they cannot drift.

   Two more confident-wrong answers came from the same defect and are fixed with
   it: *"how is this site built"* scored 1.00 on the **availability** passage,
   and *"why no WAF"* 0.54 on a WAF skills line.

**The vocabulary gap is covered by a curated `ALIASES` map, not embeddings.**
"dogs" and "Huskies" share no token, so indexing the pets line does not by
itself answer the question; same for `k8s` against `kubernetes`. The map is
query-side only and **corpus-aware**, which is the subtle part: an earlier
version that merely added every alias would have made things worse, because an
alias absent from the corpus adds `UNKNOWN_TERM_WEIGHT` to the denominator and
never matches, so `pets` expanding to four aliases with one present would score
~0.25. Only aliases the corpus contains are added, and an absent original is
dropped once an alias replaces it.

**A "list all of X" question needs a tool, not retrieval, and that is not a
tuning problem.** Oct 2026: asked for his top ten CliftonStrengths the assistant
answered with four themes, out of order. The eleven strengths passages all
scored coverage 1.00 with raw scores within 4% of each other, so
`search_experience` returned an arbitrary four, and the one passage listing all
ten ranked *last* because the length divisor penalises it. No threshold or alias
fixes that. `get_strengths` was added for the same reason
`list_certifications` and `get_skills` exist: structured, ordered, complete data
belongs behind a deterministic accessor. **If a new section is an ordered or
exhaustive list, give it a tool rather than hoping the ranker cooperates.**

**Watch the length of `ALIASES`.** It exists to cover a handful of known
mismatches, not to become a hand-built thesaurus. If it keeps growing, that is
the evidence that semantic search has become worth paying for, and
`test/retrieval.test.ts` asserts it stays under 30 entries so the signal is not
missed. See *Why there is no Knowledge Base* for what to reach for then.

**Misspellings are handled in a window, and the window has two edges.** Four
mechanisms now stand between a query token and a miss, and they are deliberately
ordered weakest-claim-last: exact match, then `ALIASES`, then `prefixCredit`'s
morphological tier, then Damerau-Levenshtein distance 1. The last one only ever
sees tokens none of the others could reach, which is what makes it safe rather
than merely tested — **every query that worked before it existed takes a path
that never calls it**, so it cannot rescore one.

The upper edge is that morphology already covers a shared prefix of
`MORPH_MIN_PREFIX` (5) or more. That is not a theory: `kubernets` was recorded in
`BACKLOG.md` as returning nothing and in fact returned 0.85, because the error is
in the last two characters and the eight-character prefix survives. The gap was
never "typos", it was **typos early enough in a word to destroy its prefix**.

The lower edge is `TYPO_MIN_PREFIX` (3), and it is the load-bearing constant.
**Derived from an adversarial sweep of plausible non-typo words, not chosen.**
Distance 1 alone rewrites `equality` into `quality` and answers a question about
equality with delivery-quality prose at coverage 1.00; `ghosts` reaches `hosts`,
`minux` reaches `linux`. Adding the usual "first letter must match" heuristic
still leaves `diving` scoring 1.00 on a Vivsoft role via `driving`. Three
separates every measured typo from every measured real word.

Two more rules worth not relaxing: **ambiguity is refused rather than guessed**
(two distance-1 candidates that are not inflections of one word means there is no
evidence for choosing, so the token stays unknown and the answer is correctly
weak), and the minimum token length is 5, because at four, distance 1 relates
node/code/mode and cost/cast/case.

**If this needs tuning, tune it tighter.** A looser rule here does not return a
worse answer, it returns a confident answer to a question nobody asked, which is
the one failure mode this whole subsystem is organised against. Add the case to
`test/retrieval.test.ts` first; the negative cases there are each a real
confident-wrong-answer that a weaker version of the rule produced.

One edge case left in deliberately: `shipd` corrects to `ships`, which is a real
corpus word and is **not** stopworded even though `shipped` is, so a visitor who
meant "shipped" gets a narrow answer rather than curated highlights. The
asymmetry is in the `STOP` list and predates the typo tier — `ships` scored 1.00
on the same passage before it existed. The realistic slip, `shiped`, stays a
miss.

**The model is the first spelling corrector, and this tier is the second — know
that before crediting it with much.** Verified end to end against the deployed
function, three turns, three different query shapes: `terrafrom` became a
`get_skills` call for `Terraform`, `obsevrability and govenrance` became
`search_experience` with `"observability and governance work"`, and even
`Vivsfot` became `get_role` with `vivsoft`, because that tool's schema
enumerates the employers. `searchPassages` never sees the raw question — it only
ever sees a query the model composed — so in the ordinary chat flow a typo is
already gone by the time retrieval runs.

What survives that is a token the model has no prior for, and this is the class
the tier genuinely earns its place on. It will not turn `m-21-13` into
`m-21-31`, because picking a digit order would be inventing a federal memo
number, and the same is true of this CV's proper nouns: `vivsfot`, `allcoud`,
`self-assurnace`. Measured, all four returned **nothing at all** before, which
the assistant reports as "the CV does not mention it" — the confident wrong
denial that the absent-term weighting was introduced to stop. `test/retrieval.test.ts`
asserts them for that reason.

**It does not follow that the model mediates everything.** It rewrites what it
believes is misspelled and passes through what it does not, and the difference
is visible in the same verification. Asked "tell me about his CI/CD work" it
called `search_experience` with `"CI/CD work"`, the visitor's own wording
unchanged — which is why the `ci/cd` normalisation in `tokenize` is
load-bearing where the typo tier is insurance. Before that normalisation this
exact query was broad with zero matches; after it, four matches at 0.97.

The practical consequence for a future session: **if `chatModelId` changes, the
value of this tier changes with it**, in either direction. A model that
normalises less makes it load-bearing; a model that normalises more makes it
dead weight. Do not conclude it is broken because a typo you tried in the UI got
answered — that is probably the model, and the way to tell is to call
`searchPassages` directly.

Re-measure after a significant corpus change:

```
cd infrastructure && cat > /tmp/cov.mjs <<'EOF'
import { build } from 'esbuild';
const r = await build({ entryPoints: ['lambda/chat/corpus.ts'], bundle: true,
  write: false, format: 'esm', platform: 'node', target: 'node22',
  loader: { '.md': 'text' } });
const m = await import('data:text/javascript;base64,' +
  Buffer.from(r.outputFiles[0].text).toString('base64'));
for (const q of ['landing zone','kubernetes','what has he shipped on AWS']) {
  const h = m.searchPassages(q, 1)[0];
  console.log(m.isBroadQuery(q) ? 'BROAD' : h.coverage >= m.MIN_COVERAGE ? 'OK' : 'WEAK', q);
}
EOF
cp /tmp/cov.mjs ./cov.mjs && node cov.mjs; rm cov.mjs
```

### No codegen, and the path filters that depend on it

The Lambda imports `frontend/lib/data/*.ts`, `resume.md` and `knowledge/*.md`
**directly**; esbuild inlines them (`loader: { '.md': 'text' }`). There is no
generated context file, because a snapshot is a third copy that drifts, and
`CLAUDE.md` requires the site and the résumé never to disagree. `cdk synth` *is*
the build step: verified that editing `jobs.ts` changes the Lambda asset hash.

**The consequence is that content lives outside `infrastructure/` while still
being an input to the Lambda asset, so every such path must be listed in
`deploy-infra.yml`:** `knowledge/**`, `frontend/lib/data/**`, `resume.md`. Both
`frontend/lib/data/**` and `knowledge/**` were omitted at first, and the failure
is silent — the edit deploys nothing and the assistant keeps serving the previous
text. **Add a path here whenever the Lambda starts importing from a new
location.**

`projectRoot` on the `NodejsFunction` is `infrastructure/`, **not** the repo
root: CDK runs the bundler with `cwd = projectRoot` and invokes
`npx --no-install esbuild`, which only walks up from cwd, and esbuild lives in
`infrastructure/node_modules`. The cross-project imports still resolve because
esbuild resolves relative to the importing file.

### Cost

Measured, not estimated: **~$0.00096 per turn**, against a $0.10/day cap, so
the cap stops at ~104 turns a day (~$3.10/month ceiling). Guardrails cost
roughly twice the model, which is why they are applied twice rather than on
every hop.

A turn's unit counts are not symmetric, and the asymmetry is load-bearing in the
arithmetic. Measured against the live guardrail: `contentPolicyUnits` is 1 on
both INPUT and OUTPUT, `sensitiveInformationPolicyUnits` likewise, but
**`topicPolicyUnits` is 1 on INPUT and 0 on OUTPUT** because denied topics only
evaluate input. So a turn is 2 content + 1 topic + 2 PII units, not 2/2/2.

`PRICES` in `lambda/chat/limits.ts` is hand-maintained and **the daily cap is
only as correct as those constants**. Every rate was verified against the AWS
Price List API on 18 Oct 2026 (list version `20261016210806`, rates effective
2026-10-01); the SKU names are listed in a comment above `PRICES`, so a re-check
is a lookup rather than an investigation. That pass found a real 20.9%
undercount: the sensitive-information units had no term at all.

Verify a rate without waiting for a bill:

```
# authoritative, and answers in seconds
aws pricing get-products --service-code AmazonBedrock --region us-east-1 \
  --filters 'Type=TERM_MATCH,Field=usagetype,Value=USE1-Guardrail-TopicPolicyUnitsConsumed'
```

Still reconcile against actuals periodically, because the Price List says what a
SKU costs and not which SKU an account is billed under: compare the
`budget#<date>` item in `cv-chat-counters-<stage>` against Cost Explorer. More
than ~20% divergence means a constant has moved.

**Cost Explorer lags far longer than the 8–24h usually quoted, and its zero is
not a zero.** On 18 Oct, hours after the first real traffic, `Amazon Bedrock` was
absent from `GetDimensionValues` for SERVICE entirely while the counters held
$0.0159 — and CE was resolving CloudFront to $0.0000000083 in the same response,
so this was missing data, not a $0 reading. Reading it as "spend is zero" is the
trap. Confirm Bedrock appears as a dimension value *before* trusting a figure.

The uncapped tail, accepted knowingly: once limits trip, rejected requests still
cost CloudFront requests, a Lambda invocation and a conditional write — roughly
$2.70 per million rejected requests. The correct control is a WAF rate-based
rule at $6/month minimum, which costs more than everything it protects. See
`BACKLOG.md` for why AWS Settings spend limits are not the answer either.

### Why there is no Knowledge Base, with the numbers

Costed in Oct 2026 before building, so it does not get revisited:

| Option | Monthly floor |
|---|---|
| OpenSearch Serverless (classic, 2 OCU minimum) | **~$350** |
| OpenSearch Serverless (dev/test, 1 OCU) | ~$88 |
| S3 Vectors | ~$0.01 |
| Bedrock Managed KB | $5/GB raw + **$1.00 per 1,000 retrievals** |
| **No RAG — search locally, send the hit** | **$0** |

The decisive number is not the storage floor, it is the retrieval fee. Managed
KB retrieval is **$0.001 per query**, against **~$0.00018** to put the relevant
passages in the prompt with Nova Lite at $0.06/1M input tokens. **Retrieval
alone would cost ~5x the entire no-RAG approach**, before any storage.

The corpus is a few hundred short passages. Keyword search over it in-process
costs nothing, adds no infrastructure, and has no cold start. If the corpus ever
reaches the point where keyword retrieval genuinely fails — not "returns a
mediocre hit", but misses answers that are present — revisit **S3 Vectors**,
which has no OCU floor, and not OpenSearch.

**Re-costed Oct 2026 against the Price List API, per query**, when the dogs
failure looked like it might be that trigger:

| Option | Per query | Against a $0.000956 turn |
|---|---|---|
| Keyword, today | $0 | — |
| + the `ALIASES` map | $0 | — |
| Build-time embeddings in the bundle | ~$0, +$0.00075/deploy | +0% |
| **S3 Vectors** | **$0.000055** | **+5.8%** |
| Managed KB retrieval | $0.001 | **+104%** |
| OpenSearch Serverless | $88–350/month floor | — |

Titan Embeddings V2 text is $0.00002/1K tokens, so embedding all ~270 passages
costs about **$0.00075** total, and S3 Vectors storage for ~1 MB of vectors is
~$0.00006/month. **Embeddings are affordable; managed KB retrieval is the one
disqualifying number**, unchanged in substance from the original costing.

It was **not** the trigger, and the distinction is worth keeping: the dogs
answer was never *present*, so no amount of semantic search would have found it.
The gap was corpus coverage plus a broken confidence metric, both free to fix.
`test/retrieval.test.ts` is now the instrument — adopt vectors on a failing case
there, not on another round of estimates.

### Content rules for `knowledge/`

`knowledge/README.md` is the authority and should be read before editing the
corpus. The short version: it is a **public** GitHub repo, git keeps every
revision, and the assistant quotes it verbatim to anyone. "Not rendered on the
page" is not "not public".

Established while writing it, and worth not relearning:

- **No customer or client names**, and watch re-identification — industry plus
  region plus headcount plus dates can name a company with no name present.
- **No colleague names.**
- **Do not put a dollar figure on AWS MAP funding.** An Oct 2026 records search
  could not substantiate the ~$1.2M the résumé carried; the closest figures were
  *budgets*, not approvals. The programme **count** is defensible, the amount is
  not, so it reads "16+ AWS MAP programs".
- **Anonymise by making a number vaguer, never larger.** Rounding ~320 VMs up to
  "~500" de-identifies and overstates; "a few hundred" does the first without
  the second.
- **No review notes in HTML comments.** The bot never sees them, but git
  publishes them, and "check the NDA" discloses the thing it worries about.
- The résumé is a full 3 pages. Any Experience edit needs
  `npm run resume && pdfinfo frontend/public/resume.pdf | grep Pages`.

## Infra quirks (learned the hard way)

### LZA Service Control Policies are active

This account sits under a Landing Zone Accelerator org. Three SCP statements
have bitten deploys:

1. **`InfrastructureProtection-SCP` → `DenyUnencryptedS3Uploads`** denies
   every `s3:PutObject` that doesn't carry the
   `x-amz-server-side-encryption` request header. S3's default bucket
   encryption is applied *after* SCP evaluation, so relying on it
   silently fails. The `deploy-site.yml` workflow already passes
   `--sse AES256` on every `aws s3 sync` / `aws s3 cp`. **If you add a
   new S3 command, include the flag.**
2. **`NetworkPerimeter-SCP` → `DenyLambdaWithoutVPC`** denies
   `lambda:CreateFunction` / `UpdateFunctionConfiguration` when
   `lambda:VpcIds` is null. Note it is Lambda *outside a VPC* that's denied,
   **not Lambda outright** — older comments in this repo said otherwise and
   nearly caused a wrong design call. In practice there's no VPC in this
   account, so any Lambda-backed CDK custom resource (`autoDeleteObjects`,
   `BucketDeployment`, the L2 OIDC provider) still fails. Adding a VPC would
   also mean a NAT Gateway (~$32/mo) for internet egress, since `ipinfo.io`
   is IPv4-only.
3. **The same network-perimeter policy** also denies based on source IP. The
   GH Actions role is exempt by its exact name, `cv-website-github-actions`
   (`DEPLOY_ROLE_NAME` in `lib/lza.ts`, used by
   `infrastructure/lib/github-oidc-stack.ts` and by both workflows' role ARN).
   **Don't rename it.** It used to carry a tag from the reserved `LZA:*`
   namespace instead; that is gone, and this repo must not set one again (a
   landing-zone SCP denies it).

### The CDK bootstrap

The account's default bootstrap (qualifier `hnb659fds`, toolkit stack
`CDKToolkit`) is deployed from `bootstrap/cdk-bootstrap.yaml`: the stock template
plus a workload-guardrail permissions boundary (`CfnExecBoundary`) on the
CloudFormation execution role. Every deploy of every stack here, and of the
private wordpress-apps repo, which shares this bootstrap, runs through that
role, so the boundary is what keeps a merged PR from reaching the landing zone.
It also denies setting or removing `LZA:*` tags.

**It is applied manually, by an admin**, with
`scripts/bootstrap-cdk.sh <account-id> [aws-profile]`. Nothing in CI runs it, and
the deploy role cannot (it can't create IAM roles). Re-run it after changing the
template or re-rendering it for a newer CDK version; the header of the template
says how. Because the boundary denies `LZA:*` tag changes, any stack that still
carried such a tag had to have it removed, through the old unbounded exec role,
before the first run.

### Cache-Control is set per-file

`deploy-site.yml` runs two `aws s3 sync` passes:

- Non-hashed files → `public, max-age=0, must-revalidate` (HTML, images,
  resume.pdf, vcf). Revalidate every request.
- `_next/static/**` → `public, max-age=31536000, immutable`. Hashed
  filenames, safe to cache forever.

Don't collapse back into one pass — hashed chunks need the long cache
for PageSpeed to stop complaining.

### ACM renewal depends on a CloudFlare record nobody looks at

Both certificates are DNS-validated against hand-added CNAMEs in CloudFlare
(`_<hash>.michaelgroff.info`, `_<hash>.dev.michaelgroff.info`, DNS only).
**ACM re-checks that record at every renewal**, so deleting one does nothing
visible for months and then the certificate expires. Dec 2026: dev's record had
gone, renewal failed on 8 Nov, and dev served an expired certificate for six
weeks while prod, whose record was intact, renewed normally.

An expired ACM certificate is `INELIGIBLE` for renewal and cannot be revived,
only replaced: bump the stage in `CERT_GENERATION` (`cv-website-stack.ts`),
which changes the logical id so CloudFormation issues a new certificate and
deletes the old one. **Restore the CNAME first** (`aws acm describe-certificate`
on the old one still returns it; ACM reuses the same record for the same domain
in the same account), or the deploy waits on validation. The record for `cv.`
is a leftover from before it became a CloudFlare redirect and is harmless.

`smoke.sh` catches an expired certificate on its first check, which is the
cheapest monitor this has.

### S3 versioning is on

30-day noncurrent retention, per `cv-website-stack.ts`. Safe to
redeploy / nuke-and-rebuild without losing prior state. The dev bucket
has `DESTROY` removal policy; prod is `RETAIN`.

---

## Image pipeline gotchas

`frontend/scripts/optimize-images.mjs` runs on every build via the
`prebuild` hook. It converts raster → WebP, caps longest side at 800 px,
and skips files where WebP would be larger than source (line-art PNGs
like `accenture.png`). Output collisions throw a loud error.

- **Don't `find public/images -name '*.webp' -delete`** blindly.
  Some WebP files (`vivsoft.webp`) are originals with no raster sibling
  — they're sources, not generated. Always check for `.jpg` / `.jpeg` /
  `.png` sibling before deleting a `.webp`.
- **Exclusion list** in the optimizer currently includes
  `diagrams/cv_infra_diagram.png` (needs full resolution for the
  ProjectShowcase lightbox). Add to that list if another hero-class
  image joins.
- **Never two sources with the same stem** (e.g. `foo.jpg` and
  `foo.jpeg`). The optimizer now throws on this, but be aware.
- Components reference `.webp` where siblings exist. If you add a new
  image, also update the component `src` to `.webp`, or run the
  historical swap script if re-running:
  ```
  python3 -c '...'  # see earlier conversation; trivial to redo
  ```

---

## Build chain

- `npm run images` — optimize-images.mjs (raster → WebP, ~1 s)
- `npm run resume` — build-resume.mjs (md-to-pdf via puppeteer, ~4 s)
- `npm run build` — runs both as `prebuild`, then `next build` with
  `output: 'export'` → static site in `frontend/out/`

Dev server: `npm run dev` on port 3000. **Next dev doesn't auto-serve
directory index files**, so local URLs like `/blog/` 404 in dev —
append `/index.html` to test those. In prod, a CloudFront Function
rewrites `/foo/` → `/foo/index.html`.

---

## Dependency management (Dependabot)

Set up July 2026. `.github/dependabot.yml` runs weekly grouped version
updates against **dev** for two independent npm projects (`/frontend`,
`/infrastructure` — not a monorepo, no workspace) plus github-actions.
`.github/workflows/ci.yml` (`on: pull_request`) builds the frontend and
runs `cdk synth` with no AWS access, so Dependabot PRs are validated
before merge.

- **No auto-merge, by design.** The direct-push dev→main flow is
  incompatible with the required-status-checks that make auto-merge safe
  (a required check would block your own pushes to dev/main). `ci.yml` is
  the prerequisite if you ever move to a PR-based flow and want it.
- **Range-keyed `overrides` do not work on CI's npm.** `ci.yml` and the deploy
  workflows run Node 20, so npm 10, which ignores keys like `"glob@>=9 <14.0.6"`;
  npm 11 locally honours them. The result is a lockfile npm 11 wrote that
  `npm ci` on npm 10 rejects as out of sync. Use a plain key or a parent-scoped
  one (`"@typescript-eslint/typescript-estree": { "minimatch": ... }`), and
  check with `npx -y npm@10 ci` before pushing.
- **Security updates ignore `target-branch`** and open against the
  default branch (`main`). With no auto-merge, they get manual review
  before reaching prod — fine.
- **`main` and `dev` drift apart, and it silently breaks the promote.**
  Security updates open against the default branch (`main`) while version
  updates target `dev`, so each branch accumulates commits the other lacks and
  neither stays an ancestor of the other. Two consequences: `git merge dev
  --ff-only` fails, and `dev` can sit on a vulnerability `main` has already
  patched. Oct 2026: `dev` ran next 16.3.3 with a critical RCE
  (GHSA-vcvr-r3jv-pc5j) for ~2 weeks while `main` was already on 16.3.8.

  Repair by merging `main` into `dev` and **regenerating both lockfiles from
  the reconciled `package.json`** rather than hand-merging lock conflicts
  (resolve `package.json` by keeping the higher range, `git checkout --ours`
  the locks, then `npm install` in each project).

  **Do not squash-merge that reconcile PR.** A squash brings the content across
  but discards the ancestry: the tip ends up with one parent, `main` is still
  not an ancestor, and `--ff-only` still fails. This happened with PR #54. If
  it has already been squashed, record the ancestry without touching the tree:

  ```
  git checkout dev && git merge -s ours origin/main
  ```

  `-s ours` keeps `dev`'s tree byte-for-byte and adds `main` as a second
  parent, restoring the `main == dev` invariant after the next promote. Only
  safe once you have confirmed `dev` is a strict superset of `main` — check
  `git diff origin/main origin/dev` shows nothing but equal-or-higher
  versions, because `-s ours` discards the other side's changes outright.
- **`sprintf-js` (GHSA-hp3w-g68c-fv3c) is unfixable and is dismissed.** Latest
  published is 1.1.3 and the advisory covers `<= 1.1.3`, so there is no version
  to upgrade to. Build-time only, via `md-to-pdf` → `gray-matter` → `js-yaml`
  → `argparse` parsing `resume.md` in CI. Dismissed as `tolerable_risk`
  (Oct 2026, both manifests). Reopen if a patched release ever ships.
- **If the alert count never drops, the dependency graph is stuck — don't wait
  it out.** In Sep 2026 this repo showed 65 alerts while `npm audit` was 0/0.
  It was not lag: GitHub's graph was frozen on a *July* lockfile snapshot, and
  **zero alerts had ever reached "fixed" state** across two successful
  remediation rounds. New advisories kept firing against the stale snapshot, so
  the count went *up* over time. Pushing corrected lockfiles does not dislodge
  it. The fix is to force a re-parse by toggling alerts off and on:

  ```
  gh api -X DELETE repos/:owner/:repo/vulnerability-alerts
  gh api -X PUT    repos/:owner/:repo/vulnerability-alerts
  ```

  65 open → 2 open within 30 seconds, and auto-close has worked since.
  **Diagnostic that tells lag from stuck:** if `state=="fixed"` count is 0
  while open alerts persist after a real fix, it's stuck, not lagging.
- **`npm audit` and GHSA disagree in *both* directions.** `browserslist`
  GHSA-73wf-gq98-2v4g was a real, current high that GitHub flagged and
  `npm audit` reported nothing about, so npm audit alone is not sufficient.
  The converse also holds: `npm audit` reports ~12 findings in `/frontend`
  that Dependabot does not flag at all, and none of them is fixable. Check
  both, and read the `npm audit` entry under *Known non-issues* before acting
  on that output.
- GitHub counts each advisory×package *instance*, so a scary "65 alerts" was
  really a handful of packages.
- **`brace-expansion` in `/infrastructure` can't be fixed by `npm audit fix`.**
  It's a *bundled* dependency inside `aws-cdk-lib`, so the only fix is bumping
  `aws-cdk-lib` itself. `npm audit fix` says so explicitly and then does
  nothing about it.
- **Intentional `ignore` rules** (each has a comment in `dependabot.yml`
  explaining why — don't "unblock" without checking the reason still holds):
  - ~~`lucide-react` major~~ **resolved Oct 2026, ignore removed.** 1.x does
    drop every brand icon (verified against 1.59.0: `Github`, `Linkedin`,
    `Twitter`, `Facebook`, `Instagram`, `Youtube`, `Slack` all absent from
    6,470 exports, and not renamed). Rather than pin indefinitely and forgo
    security updates, the three glyphs the site uses were lifted verbatim out of
    0.577 into `frontend/components/BrandIcons.tsx`, so there is no visual
    change, and lucide moved to 1.x. Brand icons were the only breaking change
    that touched this repo: lint and build passed unaltered, all 60 SVGs render,
    and the `lucide-*` class convention is unchanged. **Add any future brand
    mark to `BrandIcons.tsx`** rather than taking a dependency for it.
  - `typescript` major (both projects) → TS 7 breaks ts-node (`cdk synth`)
    and typescript-eslint (`npm run lint`); tooling isn't ready.
  - `eslint` major → eslint-config-next 16 caps at ESLint 9 (its bundled
    eslint-plugin-react uses `getFilename()`, removed in ESLint 10).
- **Linting is flat-config** (`frontend/eslint.config.mjs`, ESLint 9,
  `eslint .`). `next lint` was removed in Next 16. `public/**` is
  ignored (the byte-preserved WP archives).
- **Tailwind 4, migrated Dec 2026** (PR #75's bump, done by hand). The theme
  is CSS now (`@theme inline` in `app/globals.css`); there is no
  `tailwind.config.ts` and no autoprefixer. `npx @tailwindcss/upgrade` did the
  mechanical part. Everything below is what it got wrong or could not know,
  and each one changed the rendered page:

  - **It emitted `--font-mono: var(--font-mono)`.** `next/font` already owned
    that name, so the theme variable referred to itself. The font variable is
    `--font-jetbrains-mono` now. Don't give a `next/font` variable the same
    name as anything `@theme` declares.
  - **It emitted plain `@theme`, which resolves values once at `:root`.**
    `--font-inter` is set on `<body>` by `next/font`, so it did not exist
    there yet. `@theme inline` resolves each value where the utility is used,
    which is what the v3 config did.
  - **It emitted a bogus `@utility dark { & .card ... }`**, a duplicate of the
    `.dark &` rule already nested in `card`. Deleted.
  - **`leading-*` now beats a responsive text size.** In v3, `md:text-xl`
    quietly overrode `leading-relaxed` at md and up, because the media query
    came later. v4 keeps `leading-relaxed`. Six elements are pinned back with
    an explicit `md:leading-*` to keep the page as it was: two in `Hero.tsx`,
    three in `Education.tsx` and one in `ProjectShowcase.tsx`. This alone made
    the desktop page 78px shorter.
  - **The palette is oklch now.** The five palette colors the site uses are
    pinned to their v3 hex values in `@theme`, and the one gradient uses
    `bg-linear-to-br/srgb` so it blends as v3 did. What is left is opacity
    modifiers (`bg-emerald-500/5`) mixing in oklab, 1 to 3 levels out of 255.
  - **Buttons lost `cursor: pointer`** (v4 preflight). Restored in
    `globals.css`.

  **Verify any change like this with `scripts/visual-diff.mjs`**, which
  screenshots two builds and diffs every pixel. Build both sides the same way
  (`NEXT_PUBLIC_CHAT_ENABLED=1` on both, or neither), and run the baseline
  against itself first: it must be SAME everywhere, or the harness is the
  thing being measured. That self-check caught two harness bugs while this
  migration was being verified. For this migration the final result was
  pixel-identical full pages and 18 corner pixels in the chat textarea, from
  `focus:outline-none` becoming `focus:outline-hidden`. That mapping is the
  official one and keeps a focus outline in forced-colors mode, so it was kept.

  The `postcss-selector-parser` override that held off this migration in
  Oct 2026 (PR #51, GHSA-rj75-hqrm-r3gf) is gone. Tailwind 4 does not depend on
  that package.

---

## Archives — don't regenerate

- `frontend/public/legacy/` — 2015 WP CV (Simply Static export, paths
  rewritten to `/legacy/` prefix). ~17 MB.
- `frontend/public/blog/` — 2015–2020 WP blog (wget `--mirror`, paths
  rewritten to `/blog/` prefix). ~68 MB, 21 posts.

Both are byte-preserved from the source WP installs. Do not try to
"clean up" or reformat. The only intentional surgery:

- Legacy CV had a self-hosted Advent Pro font added because ad-blockers
  were eating the Google Fonts request. See `public/legacy/wp-content/fonts/advent-pro/`.
- Blog homepage's Visual Composer lazy-masonry widget was replaced with
  a static card grid (AJAX endpoint didn't survive the static export).

---

## Scores baseline (April 2026, at ship time)

- PageSpeed desktop: 97–99 perf, 100 best-practices, 100 SEO, 96 a11y
- PageSpeed mobile: 85–89 perf (±5 on throttled runs; run 3 times and
  take median before chasing a regression)
- 96 a11y floor is one contrast-ratio warning — no owner, fine to
  leave

---

## Known non-issues (don't "fix" without asking)

- **A branch looks stale and is not. Checked 19 Oct 2026 during a cleanup;
  don't delete it.** (A second, the parked Tailwind 4 PR #12, is gone: Tailwind 4
  landed in Dec 2026.)

  - **`backup-old-history`** (local only, 18 commits, 21 Apr 2026) is the
    pre-rewrite history. It has **no shared ancestor with `main`** and exists on
    no remote, so deleting it makes those commits unreachable permanently.
    Kept on purpose. It is local, so it clutters nobody else's clone and never
    shows in the GitHub UI, and it is deliberately *not* pushed: it predates the
    landing-zone sanitisation, so publishing it would undo part of that work.

  `fix/deps-reconcile` was the genuinely stale one — PR #54, squash-merged
  18 Oct 2026 — and was deleted. The test for "stale" is a merged or closed PR,
  not age.

- **`npm audit` in `/frontend` reports ~12 findings that cannot be fixed.
  Accepted Oct 2026; don't go chasing them.** The count (roughly 8 high /
  4 moderate) is inflated because npm audit lists every dependent along the
  chain. It is really **two** advisories, and neither has a patched release in
  existence:

  - **`braces` `<=3.0.3`** (high, stack-exhaustion DoS). The latest published
    version *is* 3.0.3 — 37 releases and the newest one is the vulnerable one.
    There is nothing to upgrade to, so the `overrides` trick that fixed
    `postcss-selector-parser` cannot work here.
  - **`sprintf-js` `<=1.1.3`** (moderate). Latest published is 1.1.3. Already
    dismissed in Dependabot for the same reason.

  **npm's own `fixAvailable` suggestions are both wrong.** For `braces` it
  says `tailwindcss@4.3.3`, but there are *two* paths to braces:
  `tailwindcss → micromatch → braces` (gone since Tailwind 4) **and**
  `md-to-pdf → chokidar@3.6.0 → braces`. Tailwind 4 removes only the first, so
  the Dec 2026 migration did not clear this finding. For `sprintf-js`
  it suggests `md-to-pdf@2.2.0`, which is a *downgrade* from the current 5.2.5.

  The second path has no room either: `md-to-pdf` is already at the latest
  published 5.2.5 and pins `chokidar: ^3.5.2`. Chokidar 5.x carries no braces
  dependency but dropped glob support entirely, so forcing it would likely
  break PDF generation. **Don't pin chokidar to "fix" this.**

  Both are `devDependencies`: build-time only, never shipped to a browser, and
  the braces advisory needs a deeply nested brace pattern in a glob you wrote
  yourself in your own CI. **Dependabot flags neither** (0 open as of
  Oct 2026) — that is consistent with the above, not a gap in coverage.
  Revisit only if `braces` publishes a patched release.
- **AWS certifications: earn years only, no status labels.** All three
  proctored AWS certs carry earn dates older than the 3-year validity window
  (SA Pro 2022-01, SA Associate 2021-04, SysOps 2023-04). Raised again in
  Sep 2026 when the resume started listing them; user's decision is to show
  the earn year and nothing else, on both the site and the resume. A bare
  "(2022)" states when it was earned and claims no currency. **Don't add
  expiry callouts, don't split Active vs Previously Held, don't remove them.**
  (Note: AWS added a Skill Builder certification-maintenance path in Jul 2026,
  so Credly earn dates may understate actual status anyway.)
- **Delivery-phase cost savings don't exist.** Confirmed Sep 2026 across the
  full document set: Assess-phase design guides defer TCO to Mobilize, the
  Mobilize readouts hold current-state baselines and forward projections only,
  and no delivery-phase TCO workbook exists for any of the 17 engagements.
  The category is deliberately absent from the resume. Don't go looking again.
- **Never use the "Business Impact at a Glance" percentages** (43% time-to-market,
  69% unplanned downtime, 45% security incidents) that appear in a customer deck.
  They are labelled "(AWS benchmark)" — vendor marketing, not delivered results.
- **Orphan images in `public/images/`** (`icagile.jpg`,
  `redhat-ansible.jpg`, `dell-poweredge-*.png`, `strengths-graphic.png`)
  — unreferenced but retained as reference material. Don't auto-clean.
- **`michael-groff.jpg` stays in the repo** even though the `.webp`
  derivative is what ships. The raster is the source.
- **`resume.pdf` is gitignored** — regenerated by CI on every build.

---

## Forking this repo (it's public)

Config lives in `infrastructure/cdk.json` → `context`. Edit that one block:

| Key | Why |
|---|---|
| `domainName`, `account` | yours |
| `githubOrg`, `githubRepo` | drives the OIDC trust policy subjects |
| `resourcePrefix` | **must change** — S3 bucket names are globally unique, so `cv-michaelgroff-*` is already taken |

Then, outside the repo:

- Repo **variables**: `AWS_ACCOUNT_ID`, `AWS_ROLE_ARN`
- Environment **variables** (`production` + `dev`): `CLOUDFLARE_ANALYTICS_TOKEN`,
  `PLAUSIBLE_SRC`, `PLAUSIBLE_DOMAIN`, `CHAT_ENABLED` (all optional). **To turn
  one off, delete it — you cannot blank it.** The GitHub API rejects an empty
  variable value with `422 Variable value cannot be empty`. `CHAT_ENABLED` also
  accepts `0`/`false`/`off`/`no` as off; the analytics tags are still
  empty-or-absent only. `CHAT_ENABLED` is per-environment on purpose, so the
  chat section can be live on dev while still hidden in prod
- **The chat backend needs more than config.** `chatModelId: ""` in `cdk.json`
  leaves it out entirely, which is the right default for a fork. To enable it you
  also need Amazon Nova model access in the target region, and — if you are under
  an LZA/SCP regime — a carve-out for the `cv-chat-*` function prefix in any
  deny-Lambda-outside-a-VPC statement, plus a network-perimeter exemption for
  the `cv-chat-exec-*` role in any SCP or RCP that denies untrusted networks
  (here it is by role name; see `lib/lza.ts`). See *The chat assistant* above
- GitHub environments named `production` and `dev` must exist — the OIDC trust
  policy matches on `repo:ORG/REPO:environment:NAME`, so a workflow without an
  `environment:` cannot assume the role
- Bootstrap `CvWebsite-OIDC` **manually** (`npx cdk deploy CvWebsite-OIDC`);
  `deploy-infra.yml` deliberately skips it, since it's the stack that grants the
  workflow its own credentials

---

## The agent team

Role agents come from the `roles` plugin and are available in any repo, so
nothing here registers them. What a repo has to supply is the two things the
team charter actually reads, and both were missing until Oct 2026.

**`./scripts/check.sh` is the gate.** The charter blocks a role agent whose run
leaves it failing. It is a shell script rather than a root `package.json` script
on purpose: this repo is two independent npm projects (`dependabot.yml` scans
`/frontend` and `/infrastructure` as separate ecosystems) and a root manifest
would imply a workspace that does not exist.

It runs lint, both typechecks, the stack assertions, `cdk synth`, and the
artifact invariants that have each regressed at least once — résumé page count,
no em dashes, the published Markdown having no leaked comments, no HTML comments
left in `knowledge/`, and no customer or colleague name in published prose.
`./scripts/check.sh fast`
skips the Next build and `cdk synth` for a quick loop.

Retrieval assertions live in `infrastructure/test/retrieval.test.ts` rather than
in the gate script. They were an inline esbuild heredoc in `check.sh`, because
jest could not import `resume.md`; `test/markdown-transform.js` gives jest the
same text loader esbuild uses, so they now run inside *infra: stack assertions*
with per-case names and a test count. Keep the negative cases: a retriever that
answers confidently for every question is worse than one that admits a miss,
because the model believes it.

It reports every failure rather than stopping at the first, and exits 1.

**`./scripts/smoke.sh [base-url]` is the other half, and tests the deployment
rather than the code.** It defaults to prod and takes a stage URL. The gate
runs offline and proves the tree is green; smoke proves the thing that shipped
works, which is a different class of failure and the one this project keeps
hitting: a wrong Plausible filename served as `/404.html` with a 200,
`CHAT_ENABLED` unset so the section silently vanished, an OAC signature failure
rewritten to HTML.

It costs nothing to run. The `/api/chat` check sends a correctly hashed but
invalid body, which exercises the entire signed path and returns a JSON error
without a model call. **Deliberately not part of `check.sh`**, which must keep
working with no network and no credentials.

**`scripts/mobile-check.mjs` is the third, and it needs a real browser.**
`smoke.sh` calls it last. Six mobile layout defects survived 218 unit tests and
every `curl` check in `smoke.sh`, because all six were computed-layout problems:
two of them were silent content loss, a table column and then company names
clipped by an `overflow-hidden` ancestor with nothing scrollable in between. It
asserts that shape rather than those instances, so a new clipped element
anywhere on the page fails too.

Three things about it that look like oversights and are not:

- **`playwright-core` is a devDependency of `frontend/`, not of the repo root.**
  There is no root `package.json` (see above) and `dependabot.yml` scans
  `/frontend` and `/infrastructure` as separate ecosystems, so a root manifest
  would leave the driver unscanned and never security-updated. The consequence
  is that a bare `import('playwright-core')` from `scripts/` cannot resolve it —
  node walks up from the script's own directory — so the script also tries a
  `createRequire` anchored at `frontend/package.json`. **It added no new `npm
  audit` findings**: the count stayed at the documented 8 high / 4 moderate.
- **`playwright-core`, not `playwright`**, because it bundles no browsers and
  drives the installed Chrome. The full package is hundreds of megabytes for a
  handful of layout assertions. The flip side is that a machine with no Chrome
  has no browser to launch, so the launch failure is a skip, not a failure.
- **It opens the chat panel, and stubs `window.plausible` before doing it.** Two
  of the six defects were the panel's own send and close buttons, so measuring
  the page at rest misses them. But the script defaults to **prod**, and an
  unstubbed run would fire a real `Chat: opened` event on every invocation —
  corrupting the funnel the S3 Vectors decision is waiting on with synthetic
  opens. Do not remove the stub to "verify analytics"; that is `smoke.sh`'s job,
  over `curl`.


`ci.yml` runs it too, but **`ci.yml` triggers on `pull_request` only, so a direct
push to `dev` never runs CI at all.** That is deliberate (the direct-push flow is
incompatible with required status checks, see *Dependency management*), but the
consequence is easy to forget: a CI-only breakage lands silently on `dev` and
first appears on the next Dependabot PR, which then looks like Dependabot's
fault. If you change anything the gate or the workflow depends on, open a
throwaway PR to exercise it rather than assuming a green local run covers it.

Two things a local run does not cover, both found exactly that way:

- **`pdfinfo` / `pdftotext` are not on `ubuntu-latest`.** `ci.yml` installs
  `poppler-utils`; the two résumé checks skip rather than fail when it is
  missing, so the script stays usable on a machine without poppler. A skip
  prints `skipped:` — if you see that in CI, the install step is broken and
  those two invariants are unchecked.
- **`infrastructure/.gitignore` ignores `*.d.ts`**, which silently swallowed the
  hand-written `lambda/chat/md.d.ts` (it declares `*.md` for esbuild's text
  loader). The Lambda typecheck passed locally only because the file was on
  disk. `!lambda/**/*.d.ts` negates it now. Anything hand-written under
  `infrastructure/` whose name looks like `tsc` output needs the same check:
  `git ls-files <path>` is the one-second confirmation.

**`CONTEXT.md` is the vocabulary.** The charter says "names from `CONTEXT.md`",
so a role agent that writes `bot` where the repo says `assistant`, or `relevance`
where it says `coverage`, is working from the wrong glossary. Add a term there
when you introduce one.

### Which roles apply here

| Role | Use it for |
|---|---|
| `roles:cloud-iac-engineer` | the CDK stacks, CloudFront, the chat backend, anything touching LZA policy |
| `roles:devops-sre` | the three workflows, the OIDC trust, the deploy and promote flow |
| `roles:fullstack-engineer` | `frontend/` components, and the chat UI in particular |

Deliberately **not** used, so nobody wires them up later and wonders why they
return nothing useful:

- the `ops:*` agents assume a running production service with Sentry and ECS.
  This is a static site plus one Lambda; there is no Sentry project and no
  cluster.
- `roles:data-ml-engineer` — there is no data platform. The chat assistant is
  keyword search over a few hundred passages, by deliberate decision.
- the `business:*` agents are for a commercial product with pricing and
  channels. This is a CV.
- `roles:product-architect` is available if a feature ever needs shaping from
  scratch again, but the site is mature and most work is content.

`.agent-team/plans/` is where a role agent's plan artifacts go, committed, the
same convention as the owner's other repos. The directory is created on first
use.

---

## On naming the landing zone in this repo

Sanitised 19 Oct 2026. The rule applied, so a future session neither re-leaks
nor over-corrects:

- **No tag keys from the protected namespace, anywhere in prose.** A key is what
  an exception turns on. Since Dec 2026 this repo needs none: the landing zone
  exempts its roles by name (`infrastructure/lib/lza.ts`), and the code no
  longer writes a key at all.
- **Nothing in `knowledge/` names a policy at all**, because the assistant
  quotes that directory verbatim to any visitor. Describe the control, not its
  identifier.
- **Stock LZA statement names are kept** in ops prose and code comments —
  the deny-unencrypted-upload, deny-Lambda-without-VPC and perimeter statements
  from the sample configuration. They ship with LZA, so naming one says only
  that this account runs LZA, which the repo makes obvious anyway, and a future
  session debugging a denial needs to know which statement fired.
- **Statements written for this org are not kept.** The kill-switch split, the
  SNS and CloudWatch guards and anything else bespoke are described by what
  they do. Those are a control inventory rather than a coupling this repo has
  to live with.

What sanitising does **not** do: the tag key is gone from the current tree but
is still in every commit before Dec 2026, on a public repo that has been forked.
If it is ever treated as sensitive, rename it in the landing-zone configuration;
this repo cannot fix that from here.

## Don'ts

- Don't commit directly to `main` — always dev-first, then merge.
- Don't amend prior commits on pushed branches.
- Don't blanket-delete generated artifacts without checking for
  hand-authored siblings.
- Don't touch SCPs on the Org account from here. Those belong to the
  LZA repo (`~/repos/GitHub/grofflabs-lza/`).
