# Assignment 14.1 — remaining evidence

Unchecked items are not completed evidence.

## Checkout results

Use the test payment method required by the assignment.
Record actual product quantities, subtotal, physical weight, final total,
customer message and whether a test order was completed.

| Case | Products and quantities | Subtotal | Weight | Final total | Customer message | Result |
|---|---|---|---|---|---|---|
| One kind | Pending | Pending | Pending | Pending | Pending | Pending |
| Two kinds | Pending | Pending | Pending | Pending | Pending | Pending |
| Three kinds + accessory | Pending | Pending | Pending | Pending | Pending | Pending |
| At least R2500, under 10 kg | Pending | Pending | Pending | Pending | Pending | Pending |
| At least R2500, over 10 kg: Family Cabin Tent + boots | Pending | Pending | Pending | Pending | Pending | Pending |
| Under R2500 | Pending | Pending | Pending | Pending | Pending | Pending |

Use the products' actual variant weights and prices, not the synthetic
values used in unit tests. Do not change product data without recording
and restoring the original values.

## Required screenshots

- [ ] kit-10-percent.png: three-kind cart at 10%.
- [ ] kit-15-percent.png: identical cart after configuration-only change.
- [ ] invalid-configuration.png: customer checkout with invalid settings.

Put screenshots under docs/screenshots/assignment-14-1.
Show the relevant items, totals and messages; omit personal/payment data.

## Required logs and operations

- [ ] Creation operation and variables saved in repo, without secrets.
- [ ] Discount created with configuration in one app-owned operation.
- [ ] Change operation and variables saved in repo, without secrets.
- [ ] 10% run log showing the configuration read.
- [ ] 15% run log showing the changed configuration read.
- [ ] Confirmation: no code change or deployment between those two runs.
- [ ] Bad-configuration checkout log showing a successful run.
- [ ] Original run and replay output match.
- [ ] Relevant run identifiers recorded without credentials.

## Fourth intentional failure: live test only

Still pending. Do not claim the local configuration tests satisfy it.

- [ ] Isolate the test to the assignment dev store.
- [ ] Preserve the safe code and valid configuration.
- [ ] Temporarily introduce a throw for invalid configuration.
- [ ] Deploy the intentionally broken version as required by the brief.
- [ ] Check out with invalid configuration.
- [ ] Record what the customer actually saw.
- [ ] Capture the failed function-run log.
- [ ] Restore safe code and valid settings.
- [ ] Redeploy the safe version.
- [ ] Verify a successful run after restoration.
- [ ] Rerun local checks before final submission.

Never leave the throwing version active or commit it as the final code.

## README cleanup before submission

- [ ] Consolidate the appended draft sections into one Discount decisions section.
- [ ] Remove superseded open questions and contradictory draft wording.
- [ ] Replace every "depends on kinds" test-table entry with an exact expectation.
- [ ] Check that every stated decision has a corresponding executable test.
- [ ] Document exact final input fields and why each is used.
- [ ] Record measured query bytes and compiled function size.
- [ ] Explain npm setup, the cutoff date and removal of pnpm workspace config.
- [ ] Add complete Run it instructions, including creation/configuration operations.
- [ ] Document who can change the reserved discount configuration.
- [ ] Record combination settings and actual checkout observations.

## PR

Title: Assignment 14.1: The Kit Deal
Base: main
Head: assignment-14-1

Include:
- Final check results.
- Six actual checkout results.
- Both configuration-change screenshots and logs.
- Invalid-configuration screenshot and successful run.
- Matching replay.
- Three saved local intentional-failure checks and restorations.
- Fourth live intentional-failure check and restoration.
- Links to the relevant evidence files.

Do not mark the PR ready while required live evidence is missing.
