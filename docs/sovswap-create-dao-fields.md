# SovSwap — Create DAO: Fields Reference

Source: `src/screens/sovswap/tabs/CreateDaoTab.tsx`

The **Create DAO** tab opens on a picker with two paths. Each path is a separate form.

- **Create New** — launch a new organisation with its own token and `.sov` domain (custom tokenomics, full governance).
- **Claim Domain** — attach an existing token to a Sovereign domain and join the registry.

---

## Path A — Create New DAO

### §1 Organisation Name
- **Field:** free text, single line.
- **Required:** yes (submit blocks with "Please enter an organisation name.").
- Placeholder: `Sovereign Coffee Cooperative`.

### §2 Organisation Type
Radio, two selectable options (the type system also defines `universal`, but this form only exposes two):

| Option | Distribution rule |
|---|---|
| **For-Profit** | 20% to Sovereign Treasury · 80% to your DAO |
| **Non-Profit** | 100% to Treasury · funded via $SOV staking |

Switching type resets the tokenomics template (For-Profit → `balanced`, Non-Profit → `foundation`), turns off custom mode, and (when switching to For-Profit) clears the welfare-sector fields.

### §2a Sovereign Welfare Sector *(non-profit only)*
- **Checkbox:** "Register as official Sovereign Network DAO (funded)".
- When checked, reveals:
  - **Select Sector** (pick one):

    | Sector | Domain suffix | Token symbol |
    |---|---|---|
    | Health | `.heal.sov` | `HEAL` |
    | Education | `.edu.sov` | `EDU` |
    | Housing | `.home.sov` | `HOME` |
    | Food | `.food.sov` | `FOOD` |

  - **Official SOV Grant Seedphrase** — secure text field (masked).

Choosing a sector changes the domain suffix from `.sov` to the sector-specific suffix (e.g. `.heal.sov`).

### §3 Collect Your Domain
- **Field:** domain name text input, sanitized to lowercase `[a-z0-9-]` only.
- Suffix shown live: `.sov`, or the welfare-sector suffix if applicable.
- Live preview: `Full domain: <name><suffix>` (defaults to `my-dao` if empty).

### §4 Token Identity
- **Token Name** — free text (placeholder `Sovereign Coffee Token`).
- **Token Symbol** — free text, auto-uppercased, **max 6 characters** (placeholder `COFFEE`).

### §5 Tokenomics Model
Pick a preset template, or check **"Create custom model"**.

The template list depends on Organisation Type.

**For-Profit templates:**

| Template | Supply | Price | Burn | Use case |
|---|---|---|---|---|
| Unicorn | 1,000,000,000 (1B) | $0.01 | 0% | Consumer apps, viral growth |
| Balanced *(default)* | 10,000,000 (10M) | $1.00 | 0% | General businesses |
| High Value | 100,000 (100K) | $100 | 0% | Investment DAOs |
| Elephant | 1,000,000,000,000 (1T) | $0.000001 | 0% | Global conglomerates |
| Deflationary | 50,000,000 (50M) | $0.50 | 2.5% | 2.5% burn per tx |
| Network | 500,000,000 (500M) | $0.05 | 0.5% | Utility velocity token |

**Non-Profit templates:** (price is always $0 — no market price on non-profit tokens)

| Template | Supply | Burn | Use case |
|---|---|---|---|
| Grassroots | 100,000,000 (100M) | 0% | Wide distribution |
| Foundation *(default)* | 1,000,000 (1M) | 0% | Established charities |
| Council | 10,000 (10K) | 0% | Expert committees |
| Global Fund | 10,000,000,000 (10B) | 0% | International aid |
| Regenerative | 50,000,000 (50M) | 1.5% | Carbon-offset burn |
| Rapid Relief | 1,000,000,000 (1B) | 0.1% | Crisis distribution |

**Custom model** (checkbox reveals):
- **Total Supply** — numeric, note "MIN 1,000" (placeholder `1000000`).
- **Initial Price ($SOV)** — decimal, **for-profit only** (placeholder `1.00`).
- **Burn Rate %** — decimal, range 0–100 (placeholder `0`).

Custom values override the selected template for the distribution preview.

### §6 Description / Mission Statement
- **Field:** multiline textarea (4 lines).
- Placeholder: `State the purpose of the organisation.`

### §7 Token Distribution *(read-only preview, computed)*
Values derive from supply / price / burn (template or custom):

| Line | For-Profit | Non-Profit |
|---|---|---|
| Initial Supply | full supply | full supply |
| DAO receives | 80% of supply | 0% |
| Sovereign Treasury | 20% of supply | 100% of supply |
| Initial Market Cap | supply × price ($SOV) | — |
| Staking APY | — | 12.5% (fixed) |
| Burn Rate | shown only if burn > 0 (`X% per tx`) | shown only if burn > 0 |

### Submit
Button: **CREATE DAO & LAUNCH TOKEN →**
On success shows: *"<name> has been registered with token $<SYMBOL> at <fullDomain>."*

---

## Path B — Claim Domain (attach existing token)

### §1 Existing DAO
- Dropdown picker — select from existing DAOs (from `mockDAOs`), shown as `<name> · $<SYMBOL>`.
- The chosen DAO's symbol drives the domain suffix (`.<symbol>.sov`).

### §2 Organisation / Website Name
- Free text (placeholder `Acme Coffee Roasters`).

### §3 Your Domain Name
- Text input, sanitized lowercase `[a-z0-9-]`.
- Suffix: `.<selected-dao-symbol>.sov`.
- Live preview: `Full domain: <name>.<symbol>.sov` (defaults to `my-org`).

### §4 Existing Token Contract Address
- Multiline mono field, no autocapitalize/autocorrect (placeholder `0x…`).

### §5 Token Symbol
- Free text, auto-uppercased, **max 6 characters** (placeholder `COFFEE`).

### §6 Current Token Supply
- Numeric field (placeholder `1000000`).

### §7 Organisation Description
- Multiline textarea (placeholder `Describe your organisation.`).

### Registration Fee
- Fixed display card: **100 $SOV** — one-time, non-refundable.

### Submit
Button: **CLAIM DOMAIN →**
On success shows: *"<fullDomain> now points to <orgName>."*

---

## Notes
- This screen is **mock/UI-only**: both submit handlers just show an `Alert` — there is no on-chain deployment wired in this component. Distribution figures are computed locally for preview.
- Domain sanitizer: `toLowerCase()` then strips anything not `a-z`, `0-9`, or `-`.
- Token symbol cap is 6 chars, uppercased, in both forms.
