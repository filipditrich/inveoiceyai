# Deep research: Czech bank connectivity beyond Fio and MONETA

**Status:** Research complete; commercial and live-data diligence required before selection

**Researched:** 2026-09-10

**Scope:** Read-only account and transaction ingestion for Invoicey payment reconciliation. Payment initiation is deliberately out of scope.

## Executive answer

Yes, Czech banks have APIs because PSD2 requires them to expose online payment
accounts. No, that requirement does **not** require banks to give every account
holder a reusable API token like Fio. The mandated interface is for a regulated
account information service provider (AISP), using the customer's explicit
consent, bank authentication, and an identity/certificate that proves the caller
is authorised. Invoicey is currently an ordinary software provider, not an AISP,
so it cannot simply register as a developer and call every bank's production
PSD2 API.[^1][^2]

Finbricks is therefore one valid way across the regulatory boundary, but it is
not the only one. At least three other serious partner routes exist:

- **GoCardless Bank Account Data** operates as an authorised AISP across the EEA
  and exposes a public aggregation API.[^3]
- **Kontomatik** is an AISP with ten Czech connections in both single- and
  multiple-access modes; its normalized transaction model explicitly includes
  Czech variable and constant symbols.[^4][^5]
- **Salt Edge Partner Program** is explicitly for companies without their own
  PSD2 licence and names accounting/ERP and reconciliation as use cases. Its EU
  legal terms route service through Czech-regulated AISPs.[^6][^7]

There are also proprietary bank APIs outside PSD2. The best next direct target
is **Komerční banka ADAA**. It is for sole proprietors and legal entities, offers
transactions, balances, card transactions, statements and event subscriptions,
uses a 12-month refresh token, and can be free at low frequency for legacy
MojeBanka users. It still needs developer onboarding, a qualified certificate,
per-user OAuth registration, and bank-specific code.[^8][^9] **Banka CREDITAS**
is another promising direct route: users generate a security key in internet
banking, but the bank only permits approved partner applications or CNB-licensed
apps. Invoicey must obtain written partner approval and clarify the effect of the
ongoing CREDITAS One migration before building it.[^10][^11]

The recommended sequence is:

1. Keep Fio and MONETA as the low-friction direct token adapters.
2. Ask CREDITAS for approved-partner status and production terms immediately.
3. Build a small KB ADAA sandbox proof before committing to a production
   adapter.
4. Run a commercial and live-data bakeoff between GoCardless, Kontomatik,
   Finbricks, and Salt Edge using the same Czech reconciliation fixtures.
5. Keep own AISP authorisation as a later strategic option, not the default next
   feature.

The central selection criterion is not “does it return transactions?” Every
candidate does. It is whether it reliably returns **business/sole-trader
accounts, VS/KS/SS, counterparty identity, stable transaction identifiers,
reversals, sufficient history, and unattended refresh** at sustainable per-
workspace economics.

## Why PSD2 does not produce a Fio-style token

### What banks are actually required to expose

PSD2 gives a payment service user the right to use an account information
service for an online payment account. The AISP must have the user's explicit
consent, identify itself to the bank for every communication session, and access
only the designated accounts and associated transactions. The bank must
communicate securely, must not discriminate without objective reason, and may
not require a bilateral contract with that AISP for the statutory service.[^1]

The regulatory technical standards then require a bank with online-accessible
payment accounts to provide at least one secure interface. A bank may expose a
dedicated API or adapt the interface used by its own customers. The technical
documentation and test facility are for authorised or applicant payment service
providers—not an unrestricted public production API for any SaaS developer.[^2]

The European Commission's PSD2 review is unusually direct about the commercial
model: banks reported substantial API implementation costs and complained that
PSD2 prevents them from charging third-party providers for the statutory API
access.[^12] That is why the banks do have “free APIs,” but the caller must first
be a regulated AISP. The scarce resource is regulated identity and compliance,
not an HTTP endpoint.

```mermaid
flowchart LR
    Customer["Invoicey customer"] -->|explicit consent + bank SCA| Bank
    Invoicey -->|ordinary SaaS; no AISP identity| Blocked["Cannot call statutory PSD2 API directly"]
    Invoicey -->|partner contract| AISP["Licensed AISP partner"]
    AISP -->|QWAC/QSeal + regulated identity| Bank["Customer's bank PSD2 API"]
    Bank -->|accounts + transactions| AISP
    AISP -->|normalized feed| Invoicey
```

### Why Invoicey cannot call itself “just a technical provider”

The technical-service-provider exclusion does cover infrastructure, storage,
authentication and related support where the provider never holds transferred
funds. But PSD2 expressly excludes account information services and payment
initiation services from that exclusion.[^13] If Invoicey obtains account data
from multiple banks under user consent and presents or uses it as an account
information service, “we only reconcile invoices” is not by itself a licensing
exception.

There may be product-specific legal structuring around who provides the regulated
service and who merely processes data for that provider. That is precisely what
the partner programmes solve: a licensed AISP contracts with the end user and
provides the regulated service, while Invoicey consumes the resulting data under
the partner contract. This must be verified in the actual agreement; an API
vendor describing itself as a technical service provider does not automatically
lend its licence to Invoicey.

### Consent and polling are real product constraints

The current SCA exemption is based on a **180-day** renewal interval, not the old
90-day interval, for balances and the most recent 90 days of transactions. A
bank can still require SCA for objectively justified security or fraud reasons.[^14]
Separately, when the user is not actively requesting the data, the RTS baseline
allows no more than four account-information requests in 24 hours unless the
bank and AISP agree a higher frequency with the user's consent.[^15]

Consequences for Invoicey:

- statutory PSD2 access is suitable for daily or several-times-daily
  reconciliation, but not for Invoicey's current five-second watch loop;
- “instant paid” UX requires a proprietary bank webhook/premium API, a payment
  initiation/acquiring signal, or a temporary user-present refresh—not generic
  unattended AIS polling;
- history available after initial consent and history available on subsequent
  refreshes can differ;
- every implementation needs visible consent expiry, reauthorisation, degraded
  status, and a statement-import recovery path.

### What data is guaranteed—and what is not

Czech law requires the account-servicing provider to share payment-account
information to the extent it is accessible to the user over the internet. A 2025
CNB interpretation says transaction-related information such as the recipient's
understandable name is in scope, while enrichment such as merchant logos,
websites and categories need not be shared.[^16]

That still does not guarantee Invoicey's ideal normalized shape. Banks can put
Czech payment symbols in dedicated fields, structured remittance information,
or unstructured text; transaction identifiers can change between pending and
booked states; and multi-currency or corporate accounts may be omitted by a
specific aggregator even when the bank technically supports them.

The Czech Banking Association maintains the voluntary Czech Open Banking
Standard (COBS), currently version 9.0, with account-information, statement and
notification definitions.[^17] It reduces conceptual variance, but explicitly
allows banks to deviate. COBS should support a shared adapter toolkit, not an
assumption that one generated client works unchanged against every Czech bank.

## Access models available to Invoicey

| Route                                 | Who is the regulated account-information provider?         | User setup                 | Technical burden                      | Coverage                                | Invoicey fit                      |
| ------------------------------------- | ---------------------------------------------------------- | -------------------------- | ------------------------------------- | --------------------------------------- | --------------------------------- |
| Fio/MONETA-style account-holder token | Bank provides proprietary service directly to its customer | Paste token                | Low per bank                          | One bank                                | Best when available               |
| Proprietary business/premium API      | Bank provides service directly to business customer        | OAuth or certificate setup | Medium–high per bank                  | One bank                                | Selective direct expansion        |
| Licensed aggregator partner           | Aggregator or its licensed partner                         | Bank redirect + SCA        | One platform plus field normalization | Many banks                              | Best route to broad coverage now  |
| Invoicey becomes AISP                 | Invoicey                                                   | Bank redirect + SCA        | Regulation plus every bank            | Potentially all online payment accounts | Strategic later option            |
| Statement import                      | No live AIS service                                        | Upload/export              | Format adapters                       | Broad but manual                        | Required fallback                 |
| Notification email                    | No complete AIS service                                    | Configure forwarding       | Fragile parsers                       | Varies                                  | Signal only, not ledger authority |

These routes can coexist. Direct adapters should preserve superior bank-specific
data and latency; an aggregator can cover the long tail; statement imports can
backfill history and recover from consent outages. They should all feed the same
immutable payment ledger.

## Direct bank options

### Current baseline: Fio and MONETA

Fio remains the cleanest Czech implementation. The account owner or authorised
person creates the token in internet banking, the API is free, and movements or
statements are available in XML, MT940, OFX, GPC, CSV, JSON, HTML and PDF.[^18]
Its proprietary conditions permit bank-defined token expiry such as 180 days;
Invoicey's existing adapter already models renewal and rate limits.[^19]

MONETA's passive account-holder API is also free. One token can cover up to 100
accounts, has a bank-defined maximum life of 90 days, can auto-extend on internet
banking login, and returns at most 90 days of history. The published limit is
5,000 passive calls per day.[^20]

These two services are exceptions because the bank separately productized a
customer-controlled machine credential. They are not the generic PSD2 model.

### Direct comparison

| Bank / service                                     |                               No Invoicey AISP licence? | Customer segment                                               | Auth and renewal                                                                  | Useful read capability                                                                    | Published customer cost                                                                               | Direction                    |
| -------------------------------------------------- | ------------------------------------------------------: | -------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------- |
| Fio API Bankovnictví                               |                                                     Yes | Personal and business account users with authority             | Self-service token; bank may cap around 180 days                                  | Transactions and statements in multiple formats                                           | Free                                                                                                  | Keep                         |
| MONETA API                                         |                                                     Yes | MONETA internet-banking clients                                | Self-service token; max 90 days, login auto-extension optional                    | Accounts, balances, up to 90 days of transactions                                         | Passive operations free                                                                               | Keep                         |
| KB ADAA                                            |                                                     Yes | Sole proprietors and legal entities                            | Qualified software statement, per-user OAuth registration, 12-month refresh token | Accounts, balances, pending/booked/card transactions, PDF statements, event subscriptions | Legacy channel: up to 50 response pages/month free; then 100/500 CZK tiers. KB+ has 100/500 CZK tiers | **Prototype next**           |
| CREDITAS API                                       | Only if Invoicey is an approved partner; otherwise AISP | Account owners/authorised users, subject to partner acceptance | Self-service bearer key after app approval                                        | Account, balance, history, statement export; optional payment creation                    | Not sufficiently public                                                                               | **Commercial discovery now** |
| Česká spořitelna Premium API                       |                   Yes, under commercial bank onboarding | Business accounts                                              | Developer/commercial onboarding                                                   | History, statements, payments, real-time movement notifications, cards                    | 300 CZK per connected account/month in current corporate tariff                                       | Demand-led                   |
| Raiffeisenbank Premium API                         |                                                     Yes | Entrepreneur/corporate customers                               | Client ID plus customer-issued PKCS#12 mTLS certificate; annual unblock           | Accounts, balances, ≤90-day posted/intraday transactions, statements, payments            | 500 CZK/month introduced in 2024; verify current package/contract                                     | Demand-led                   |
| ČSOB Business Connector                            |                                                     Yes | CEB business/corporate clients                                 | Customer-side service/API and communication certificate                           | File exchange: statements, advices, rates and payment batches                             | Contractual; current public price not confirmed                                                       | Enterprise only              |
| UniCredit BusinessNet Connect                      |                                                     Yes | Business/corporate clients                                     | Host-to-host contract and file transport                                          | MT940/MT942, PDF and CSV reports; payment files                                           | Contractual                                                                                           | Enterprise only              |
| Air Bank / mBank / Partners / Trinity standard API |                                                      No | Online payment accounts                                        | AISP identity, eIDAS certificates, OAuth/SCA                                      | Statutory AIS                                                                             | Bank API access free to AISP                                                                          | Aggregator or own AISP only  |

#### Komerční banka ADAA: the strongest buildable next adapter

KB's proprietary Account Direct Access API is materially different from its
PSD2 interface. The product page limits it to sole proprietors and legal
entities and states that account access is renewed every 12 months. The API
provides transaction history, card transactions, balances and movement
notifications.[^8]

The onboarding is heavier than a pasted token but is fully documented:

1. Invoicey registers in the KB developer portal and subscribes to Client
   Registration, OAuth2 and ADAA.
2. Invoicey creates a software statement signed with a qualified certificate
   from a bank-accepted authority such as I.CA or PostSignum.
3. Each customer completes one application-registration redirect. KB returns a
   customer-specific `client_id` and `client_secret` encrypted to Invoicey.
4. The customer completes the OAuth authorisation redirect and chooses scopes
   and accounts.
5. Invoicey stores the resulting refresh token, valid for 12 months, and rotates
   access tokens server-side.[^9]

KB normally returns up to two years of transaction history. Pending-to-booked
transitions can be linked using `references.accountServicer`, which KB instructs
clients to treat as the payment lifecycle identifier. Default history is 90
days; paging must continue within ten seconds, and normal transaction download
is limited to once per hour unless a higher product tier or notifications are
used.[^21]

The free tier needs careful interpretation. For legacy MojeBanka/MojeBanka
Business clients, up to 50 downloaded response pages per month is free; a page
contains at most 100 records. More frequent profiles cost 100 or 500 CZK per
entity per month. KB+ starts at the paid frequency tiers.[^8] A quiet OSVČ account
synced once per business day may fit the free allowance, but pagination makes
the price activity-dependent. Invoicey should show the expected bank fee before
connection and avoid claiming “KB is free” generally.

**Prototype acceptance:** prove the OAuth/client-registration lifecycle, inspect
real Czech incoming payments for VS/KS/SS and counterparty fields, verify event
subscription availability in production, and confirm whether Invoicey can use
one software statement across all customer registrations.

#### CREDITAS: potentially simple, commercially gated

CREDITAS currently describes a customer-generated security key that authorises
read access to account details, balances, transaction history, statement export,
and optionally preparation of payments. The key is sent as an Authorization
Bearer credential.[^10] That looks close to Fio and MONETA from the end-user's
perspective.

The blocker is explicit: only bank-verified partner applications or applications
licensed by CNB may use the access. This is not a public production API where a
user can paste a key into any unknown SaaS. Invoicey should request approved
partner status and ask for:

- production onboarding and approval criteria;
- commercial fees and any minimum volume;
- permission for a multi-tenant SaaS to store encrypted read-only keys;
- exact token lifetime, rotation and revocation rules;
- supported business/sole-trader account types;
- current transaction schema and VS/KS/SS behavior;
- the future of the proprietary key API after the CREDITAS One migration.

The final item matters because CREDITAS is migrating its statutory PSD2 service
to a new COBS-based OAuth2 platform and says existing TPP and account
registrations will need to be repeated before the legacy PSD2 service is shut
down.[^11] That announcement concerns PSD2, not unambiguously the proprietary
partner-key product. No implementation should start until the bank confirms the
partner API's post-migration contract in writing.

#### Česká spořitelna Premium API

Česká spořitelna's Premium API has the right functionality: statements,
transaction history, payment initiation, immediate movement notifications and
corporate card data.[^22] The 2026 corporate tariff lists 300 CZK per connected
account per calendar month.[^23] This can support Invoicey's real-time payment
watch better than generic AIS, but the end customer bears a visible recurring
bank cost. It becomes attractive when a meaningful number of paying Invoicey
workspaces request Spořitelna and value instant matching.

#### Raiffeisenbank Premium API

Raiffeisenbank exposes account lists, balances, posted transactions including
intraday movements, statements, payment batches and exchange rates. Most calls
require mTLS with a PKCS#12 certificate generated by each bank user. The user
must grant method/account rights and provide the certificate password; the
certificate can live for years but is automatically blocked annually until the
user unblocks it. Transaction and statement query periods are capped at 90
days.[^24]

RB introduced a 500 CZK monthly connection fee in September 2024.[^25] Current
package bundling should be confirmed before quoting a customer. Even if the fee
is acceptable, encrypted certificate upload, password handling and annual
unblock UX create substantially more support burden than KB OAuth.

#### ČSOB and UniCredit host-to-host channels

ČSOB Business Connector is an installed service or API in the CEB customer's
environment that exchanges files with the bank, including statements, advices,
rates and payment batches, using communication certificates.[^26] UniCredit's
BusinessNet Connect similarly automates MT940 daily statements, MT942 intraday
reports, PDF/CSV outputs and payment-file uploads.[^27]

These are real direct integrations, but they are corporate treasury/file-channel
products rather than self-serve SaaS connections. They make sense if Invoicey
moves upmarket and a specific customer sponsors the integration. They should not
drive the small-OSVČ roadmap.

## Licensed aggregator options

### Comparison

| Candidate                    | Licence-cover claim                              | Verified Czech evidence                                                                                         | Czech symbol evidence                                 | Business-account evidence                                                                             | Public commercial clarity        | Research verdict                             |
| ---------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------- | -------------------------------------------- |
| Finbricks MULTIBANK          | Explicitly serves partners without PSD2 licence  | Local CEE focus; ABRA example covers KB, ČS, MONETA, Fio, Air, mBank and RB, with ČSOB/UniCredit non-guaranteed | Must inspect payload                                  | Accounting/ERP positioning; exact account types depend on bank                                        | Tailored quote                   | Strongest local/operator candidate           |
| GoCardless Bank Account Data | Authorised AISP across EEA                       | Service available across EEA; exact Czech institutions retrievable from authenticated API                       | Not documented as dedicated fields                    | Must test institution/account types                                                                   | Exact current pricing not public | Easiest public API spike                     |
| Kontomatik                   | Provides AIS and continuous access               | Exactly 10 Czech multiple-access targets shown                                                                  | Explicit `variableSymbol` and `constantSymbol` fields | Public matrix shows corporate/sole-trader only for UniCredit and Revolut; others listed as individual | Contract required                | Excellent data-fit, account-type caveat      |
| Salt Edge Partner Program    | Explicit programme for unlicensed partners       | EU service legally routed through Czech-regulated AISPs; exact live Czech list not public                       | Must inspect payload                                  | Claims personal and business account aggregation                                                      | Sales-led                        | Serious fourth bidder                        |
| Enable Banking               | No licence cover; customer must be regulated TPP | Czech docs support ČS, ČSOB, KB and RB, not MONETA/Fio                                                          | Bank-dependent                                        | Bank-dependent                                                                                        | Sales-led                        | Useful only with Invoicey's own AISP licence |

No provider should be chosen from its marketing bank count. “Supports bank X”
can mean personal accounts only, a one-time access flow, only CZK currency, weak
counterparty fields, or an unstable fallback connector. Invoicey specifically
needs recurring access to business or sole-trader accounts and payment-reference
fidelity.

### Finbricks MULTIBANK

Finbricks says MULTIBANK provides transaction history and payments through one
normalized API, focuses on CEE, is intended for accounting/ERP systems, and can
serve partners without their own PSD2 licence. Onboarding is a contract followed
by API credentials; pricing is tailored.[^28]

The public ABRA implementation demonstrates a concrete regulated arrangement:
Komerční banka provides the account-information service, Finbricks supplies the
technology, and the ERP processes the data. Its published coverage lists full
functionality for KB, Česká spořitelna, MONETA, Fio, Air Bank, mBank and
Raiffeisenbank, while ČSOB and UniCredit are non-guaranteed. Fio and mBank are
listed as domestic-transactions-only.[^29]

This is strong evidence of real Czech operational experience, but not a promise
that Invoicey receives identical coverage or terms. Ask whether KB will be the
regulated provider for Invoicey end users, whether each user signs a separate KB
contract, whether onboarding can be fully remote, and whether the payload
preserves bank-native payment symbols and stable identifiers.

### GoCardless Bank Account Data

GoCardless documents an ordinary REST flow: obtain JWT credentials, list
institutions by country, create an end-user agreement and requisition, redirect
the user to the bank, then fetch account details, balances and transactions. It
operates as an authorised AISP throughout the EEA and advertises up to 24 months
of history and up to 90 days of continuous access; bank rate limits can be as
low as four calls per account per day.[^3][^30]

The main advantage is low technical evaluation friction: Invoicey can create a
developer account and query the live Czech institution endpoint before a large
integration. The main risks are commercial uncertainty and data loss through a
generic normalized schema. Public docs expose counterparty, description, amount
and balances, but do not promise first-class VS/KS/SS. The reported 90-day
continuous-access default is also shorter than the current 180-day regulatory
SCA interval, so contract and per-bank behavior must be clarified.

### Kontomatik

Kontomatik's public coverage dashboard currently shows ten Czech banks in both
single- and multiple-access modes. Multiple access lasts up to 180 days.[^4] Its
transaction documentation explicitly models `variableSymbol` and
`constantSymbol`, which is unusually relevant to Czech invoice matching.[^5]

The catch is account type. Kontomatik's current Czech matrix lists individual
accounts for most domestic banks; only UniCredit and Revolut explicitly show
corporate and sole-trader coverage. It also notes limitations such as only CZK
currency folders for some targets and low counterparty-IBAN availability in its
observed quality statistics.[^4] Invoicey must not infer that a successful
consumer connection proves OSVČ/business coverage.

Kontomatik remains worth a serious trial because a provider that preserves
Czech symbols may outperform a broader aggregator for Invoicey's actual job.
The trial should use business accounts at KB, ČS, ČSOB, RB and Air Bank, not just
the vendor's demo data.

### Salt Edge Partner Program

Salt Edge explicitly markets its Partner Program to companies without a PSD2
licence and lists accounting/ERP, automatic transaction import and account
reconciliation as use cases. It claims both personal and business accounts and
daily synchronization.[^6][^31] Its EU partner terms identify Spendee a.s. or
BudgetBakers s.r.o.—both Czech-regulated AISPs—as possible contracting service
providers for EEA payment accounts.[^7]

This is a credible answer to “is Finbricks the only option?” It is not a selected
answer yet: exact Czech bank coverage, business-account coverage, payment-symbol
fidelity, pricing, data residency and the end-user contracting flow are not
public enough. Include it in the RFI and require a live Czech proof.

### Enable Banking is not the same kind of alternative

Enable Banking is useful technical infrastructure for a regulated TPP. Its own
getting-started guide says the customer uses Enable Banking as a technical
service provider while maintaining the direct regulated relationship with end
users.[^32] Its Czech page says it does not provide services directly to Czech
payment-service users, although TPPs operating in Czechia may use its API. It
currently documents integration for Česká spořitelna, ČSOB, KB and RB, but not
MONETA or Fio.[^33]

Therefore it is a possible implementation platform **after** Invoicey obtains
AISP authorisation. It does not currently replace that authorisation in the way
Finbricks, GoCardless, Kontomatik or Salt Edge can potentially do.

## What becoming an AISP would mean

Invoicey can pursue its own Czech authorisation as a _správce informací o
platebním účtu_. Czech Act No. 370/2017 says this activity requires CNB
permission. The applicant must have its registered and actual seat in Czechia,
a credible three-year business plan, professional insurance or comparable
guarantee, suitable technical/personnel/organisational resources, a compliant
governance and control system, and trustworthy and suitably experienced
management. CNB's statutory decision period is three months only after a
complete, defect-free application.[^34]

CNB publishes a specific electronic application and mandatory annex list. Its
current methodology applies the payment-institution assessment proportionally
to AIS-only applicants, including the business model, outsourcing, technology,
governance, controls and operational risk.[^35][^36] EBA rules require
professional indemnity insurance or a comparable guarantee.[^37]

An AIS-only provider benefits from a lighter PSD2 regime than a payment
institution that moves money. Article 33 exempts it from much of the ordinary
authorisation and prudential procedure, including the normal initial-capital
path, while retaining specified application, registration, security and conduct
requirements.[^38] “No fixed initial capital” should not be confused with “cheap
or simple.” Invoicey would still need, at minimum:

- legal scoping and the CNB application dossier;
- programme of operations and three-year financial plan;
- fit-and-proper management evidence;
- governance, risk, internal control, outsourcing and incident procedures;
- DORA-aligned ICT risk and third-party controls;
- professional indemnity insurance or comparable guarantee;
- customer terms, explicit consent records and privacy/data-retention controls;
- eIDAS QWAC/QSeal certificates and rotation;
- EBA/CNB registry presence and bank-by-bank production onboarding;
- support for SCA, consent renewal, revocation and bank outages;
- regulatory reporting, audit evidence and ongoing supervision.

After that, the bank cannot make statutory access depend on a commercial
contract and must treat the AISP's valid requests non-discriminatorily.[^1] COBS
can reduce adapter duplication, and a technical provider such as Enable Banking
can absorb part of the bank-integration burden. Invoicey still owns the regulated
customer relationship and compliance programme.

Own AISP becomes rational when at least one of these is true:

- aggregator fees at proven scale exceed the full compliance and engineering
  cost of owning the licence;
- reliable bank connectivity is a primary product moat rather than supporting
  functionality;
- Invoicey needs control over bank coverage, outage handling and raw fields that
  aggregators cannot contractually provide;
- European expansion makes a passportable regulated capability strategically
  valuable.

It is not justified merely to add three more Czech bank logos.

### PSD3 / PSR will not create public customer tokens

The successor EU payment-services package reached provisional political
agreement in November 2025, and the European Parliament's ECON committee
approved the negotiated text in May 2026. The Parliament still described it as
“close to adoption” in its May 2026 tracker.[^39] The agreed direction reduces
open-banking obstacles and adds user permission dashboards, but the access is
still for **authorised open-banking providers**.[^40]

Invoicey should track the final text and transition dates, but should not wait
for PSD3/PSR as if it will force banks to issue Fio-style keys to arbitrary SaaS
applications. It improves the regulated rails; it does not remove the train
ticket.

## Fit with Invoicey's current architecture

The existing ledger is directionally correct: a connection discovers bank
accounts; provider payloads normalize into immutable transactions; matching and
allocation are downstream. New connectivity should deepen that seam rather than
create a separate “aggregator payment” model.

The implementation is not yet fully provider-pluggable. `BankProvider` is a
two-value union, the database constraint permits only `fio` and `moneta`, and
sync dispatch is repeated across actions, cron, watch sessions, connection
listing and administrative paths. Before adding a third provider, define a
single connector contract and registry.

An aggregator introduces a two-dimensional identity that the current model does
not express cleanly:

- **connector/provider:** `gocardless`, `kontomatik`, `finbricks`, `salt_edge`;
- **institution:** `KB`, `CSAS`, `CSOB`, `AIRBANK`, and so on.

Do not flatten both into `provider = "kb"`. The connector controls credentials,
consent, rate limits and external IDs; the underlying institution controls bank
code, field quality and customer expectations. Persist both so migrations,
outage attribution and reconciliation provenance remain honest.

Recommended future seam:

```ts
interface BankConnector {
  readonly id: string;
  discoverAccounts(
    connection: StoredConnection,
  ): Promise<DiscoveredBankAccount[]>;
  syncTransactions(input: SyncWindow): Promise<NormalizedTransactionBatch>;
  refreshConnection?(connection: StoredConnection): Promise<ConnectionRefresh>;
  revoke?(connection: StoredConnection): Promise<void>;
  limits(connection: StoredConnection): ProviderLimits;
}
```

The connection secret also needs to become a versioned credential envelope,
not an assumed single token. KB needs per-user client credentials plus refresh
tokens; RB needs certificate bytes plus password and unblock metadata;
aggregators need consent/requisition IDs and provider tokens. Store the least
secret material possible and retain the current encrypted-at-rest discipline.

Generic PSD2 cadence must be distinct from the instant-payment watch loop. A
connector should declare whether it supports:

- `scheduled` refresh, normally one to four times daily;
- `user_present` refresh;
- `webhook` or bank event subscriptions;
- `watch` polling and its minimum interval.

Unsupported capabilities must not silently fall back to abusive polling.

## Required vendor bakeoff

### Phase 1: written RFI

Send the same questions to GoCardless, Kontomatik, Finbricks and Salt Edge:

1. Are you the regulated AISP for Czech end users, or must Invoicey hold its own
   authorisation?
2. Which legal entity contracts with the end user, and can the consent and bank
   redirect be embedded in Invoicey?
3. Provide the current production institution list for Czechia and identify
   personal, sole-trader and corporate account support separately.
4. For each major bank, what initial history and recurring history are
   available?
5. What are the consent lifetime, SCA renewal flow, unattended refresh frequency
   and webhook options?
6. Show the exact normalized transaction schema for Czech domestic payments,
   especially VS, KS, SS, payer/payee account, bank code, IBAN, counterparty
   name, message and end-to-end reference.
7. How are pending-to-booked transitions, reversals, returned transfers,
   duplicate IDs and corrections represented?
8. What is the price per connected user, connection, account, refresh and/or
   transaction? Include minimum commitment, sandbox, setup, support and overage.
9. What SLA, status API, incident history, support response and bank-connector
   maintenance commitments apply?
10. Where is data processed and retained; which subprocessors are used; can raw
    payload retention be disabled; what DPA and deletion APIs are available?
11. Can connections and identifiers be exported if Invoicey changes provider?
12. Are production test accounts or sponsored penny-transfer tests available?

### Phase 2: live fixture harness

Use the same real, consented business-account fixtures against every shortlisted
provider. At minimum test KB, Česká spořitelna, ČSOB, Air Bank and
Raiffeisenbank. Include:

| Fixture                                     | Expected evidence                                        |
| ------------------------------------------- | -------------------------------------------------------- |
| Domestic CZK incoming payment with VS/KS/SS | All symbols separately or losslessly recoverable         |
| Incoming payment with message but no VS     | Counterparty and message preserved                       |
| Pending then booked transaction             | Stable lifecycle link; no duplicate ledger credit        |
| Reversal or returned transfer               | Explicit relationship or deterministic recovery evidence |
| Same amount paid twice                      | Distinct stable transaction IDs                          |
| Multi-currency account/payment              | Correct account currency and transaction currency        |
| More than one response page                 | Complete pagination without pricing/cursor surprises     |
| Consent refresh after days of inactivity    | Background sync without user login                       |
| Revoked/expired consent                     | Typed error and reconnect path                           |
| Provider replay of old data                 | Idempotent re-import                                     |

Score field **completeness and stability per bank**, not only connection success.
A pretty OAuth redirect that drops the variable symbol is a failed Invoicey
integration.

### Phase 3: commercial decision

Calculate total cost per active connected workspace at 100, 1,000 and 10,000
connections. Include support tickets, consent churn and engineering maintenance,
not just API fees. Compare that with direct KB/CREDITAS coverage plus manual
statement import and with the fixed programme cost of becoming an AISP.

## Recommended decision

### Now

- **Do not collapse into “Finbricks or nothing.”** Treat Finbricks as the local
  benchmark and invite GoCardless, Kontomatik and Salt Edge into the same RFI.
- **Contact CREDITAS first.** If approved-partner status is attainable and the
  bearer-key API survives CREDITAS One, it could be the third low-friction bank.
- **Build a KB ADAA sandbox spike.** It is the clearest production-documented
  direct expansion and a good test of whether Invoicey's connection model can
  handle OAuth credentials cleanly.
- **Keep statement import on the roadmap.** It is required for backfill,
  unsupported business-account types, consent outages and audit recovery even
  after an aggregator ships.

### After vendor responses

Choose one of two product shapes:

1. **Hybrid direct + aggregator:** retain Fio/MONETA (and possibly
   KB/CREDITAS) directly, use the selected AISP partner for other banks, and show
   provider-specific latency/consent expectations. This maximizes data quality
   and preserves the current instant watch where available.
2. **Aggregator-first for all new connections:** simpler UX and operations, but
   only if the partner proves business-account coverage and Czech payment fields
   and does not materially worsen Fio/MONETA latency or economics.

The hybrid model is the current recommendation. Direct adapters are already
built and offer capabilities generic PSD2 cannot match; removing them would pay
an aggregator to deliver a weaker version of an existing connection.

### Later

Open a separate AISP strategy only after the vendor bakeoff provides actual
pricing and Invoicey has measured bank demand. If own authorisation is selected,
write an ADR and a regulatory programme plan before bank adapter implementation.
It changes Invoicey's operating model, not just its API client.

## Conclusions

The banks are complying with open banking, but PSD2 is business-to-regulated-
provider access—not user-to-arbitrary-script access. Fio and MONETA voluntarily
added a different, friendlier account-holder API product. Most banks did not.

Invoicey nevertheless has more options than the old research implied:

- KB ADAA is a credible direct third adapter.
- CREDITAS may offer an even simpler approved-partner route.
- Finbricks has strong local credibility but is not unique.
- GoCardless, Kontomatik and Salt Edge all offer plausible licence-covered
  aggregation paths, with different uncertainties.
- Own AISP authorisation is legally possible but strategically heavyweight.

The next move should be evidence-producing, not architecture-by-marketing-page:
get written commercial answers, run the same real Czech business transactions
through each candidate, and select on reconciliation fidelity and lifetime cost.

## Sources

[^1]: European Parliament and Council, [Directive (EU) 2015/2366, Article 67](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A02015L2366-20250117).

[^2]: European Commission, [Delegated Regulation (EU) 2018/389, Articles 30–32](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A32018R0389).

[^3]: GoCardless, [Bank Account Data overview](https://docs.gocardless.com/docs/bank-account-data).

[^4]: Kontomatik, [Account Information Service coverage](https://developer.kontomatik.com/coverage).

[^5]: Kontomatik, [Transaction data documentation](https://developer.kontomatik.com/docs/).

[^6]: Salt Edge, [Data Aggregation and Partner Program](https://www.saltedge.com/products/account_information).

[^7]: Salt Edge, [Partner terms of use](https://www.saltedge.com/legal/partner_terms_of_use).

[^8]: Komerční banka, [Account Direct Access (ADAA)](https://www.kb.cz/en/kbapi/kb-api-services/account-direct-access).

[^9]: Komerční banka, [ADAA developer onboarding](https://developers.kb.cz/service/AccountDirectAccessAPI-v2).

[^10]: Banka CREDITAS, [CREDITAS API](https://www.creditas.cz/creditas-api).

[^11]: Banka CREDITAS, [CREDITAS One open-banking migration](https://www.creditas.cz/otevrene-bankovnictvi-one).

[^12]: European Commission, [Report on the review of PSD2, COM(2023) 365](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A52023DC0365).

[^13]: European Parliament and Council, [Directive (EU) 2015/2366, Article 3(j)](https://eur-lex.europa.eu/eli/dir/2015/2366/oj).

[^14]: European Commission, [Delegated Regulation (EU) 2022/2360](https://eur-lex.europa.eu/eli/reg_del/2022/2360/oj/eng).

[^15]: European Banking Authority, [Q&A 2018_4210: unattended AISP access](https://www.eba.europa.eu/single-rule-book-qa/qna/view/publicId/2018_4210).

[^16]: Česká národní banka, [RS2025-12: data shared with an AISP](https://www.cnb.cz/cs/dohled-financni-trh/legislativni-zakladna/stanoviska-k-regulaci-financniho-trhu/RS2025-12).

[^17]: Czech Banking Association, [Czech Open Banking Standard](https://github.com/czech-ba/COBS).

[^18]: Fio banka, [API Bankovnictví](https://www.fio.cz/bankovni-sluzby/api-bankovnictvi).

[^19]: Fio banka, [Internetbanking terms](https://www.fio.cz/docs/cz/VSP_IB_250407.pdf).

[^20]: MONETA Money Bank, [Product conditions for account-holder API access](https://www.moneta.cz/documents/20143/11819261/zpp-sluzby-pristupu-api.pdf/d09a7d93-c0db-0ea3-ccb7-9976f357c13c?t=1616001711000).

[^21]: Komerční banka, [ADAA transaction-history contract](https://developers.kb.cz/service/AccountDirectAccessAPI-v2/transactions).

[^22]: Česká spořitelna, [Premium API](https://www.csas.cz/cs/otevrene-bankovnictvi/premium-api).

[^23]: Česká spořitelna, [Corporate price list effective 1 February 2026](https://www.csas.cz/banka/content/inet/internet/cs/RR_KORP.ACH..xml%2Cpdf_IE).

[^24]: Raiffeisenbank, [Premium API production documentation](https://developers.rb.cz/premium/documentation/01rbczpremiumapi).

[^25]: Raiffeisenbank, [September 2024 corporate tariff change](https://www.rb.cz/attachments/podminky/2024/09/cenik-corp-01092024-zmeny.pdf).

[^26]: ČSOB, [Business Connector user guide](https://www.csob.cz/documents/10710/15532355/csob-business-connector-users-guide.pdf).

[^27]: UniCredit Bank, [BusinessNet Connect product sheet](https://www.unicreditbank.cz/content/dam/cee2020-pws-cz/cz-dokumenty/BusinessNet_Connect_Produktovy_list.pdf).

[^28]: Finbricks, [MULTIBANK](https://www.finbricks.com/).

[^29]: ABRA and Finbricks, [Online statements and supported banks](https://abra.finbricks.com/).

[^30]: GoCardless, [Bank Account Data quickstart](https://docs.gocardless.com/docs/bank-account-data/quickstart-guide).

[^31]: Salt Edge, [Partners Account Information API](https://docs.saltedge.com/partners/v1/).

[^32]: Enable Banking, [Getting started for regulated TPPs](https://enablebanking.com/docs/tpp/getting-started).

[^33]: Enable Banking, [Czech Republic market specifics](https://enablebanking.com/docs/markets/cz).

[^34]: Czech Republic, [Act No. 370/2017 Coll., §§ 41–43](https://www.cnb.cz/export/sites/cnb/cs/legislativa/.galleries/zakony/zakon_370_2017.pdf).

[^35]: Česká národní banka, [AISP authorisation forms and mandatory annexes](https://www.cnb.cz/cs/dohled-financni-trh/vykon-dohledu/povolovaci-a-schvalovaci-rizeni/povolovaci-schvalovaci-rizeni-a-zapis-do-registru-platebni-instituce-a-poskytovatel-platebnich-sluzeb-maleho-rozsahu/index.html).

[^36]: Česká národní banka, [2025 payment-services authorisation methodology](https://www.cnb.cz/export/sites/cnb/cs/platebni-styk/.galleries/pravni_predpisy/download/2025-05_metodika_zps_verze_2.pdf).

[^37]: European Banking Authority, [Professional indemnity insurance under PSD2](https://www.eba.europa.eu/guidelines-criteria-how-stipulate-minimum-monetary-amount-professional-indemnity-insurance-under).

[^38]: European Parliament and Council, [Directive (EU) 2015/2366, Article 33](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A02015L2366-20250117).

[^39]: European Parliament, [Payment Services Regulation legislative train, May 2026](https://www.europarl.europa.eu/legislative-train/carriage/revision-of-eu-rules-on-payment-services/report?sid=10301).

[^40]: Council of the European Union, [Provisional agreement on the payment-services package](https://www.consilium.europa.eu/en/press/press-releases/2025/11/27/payment-services-council-and-parliament-agree-to-step-up-the-fight-against-fraud-and-increase-transparency/).
