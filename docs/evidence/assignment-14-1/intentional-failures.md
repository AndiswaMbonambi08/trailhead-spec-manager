# Assignment 14.1 — intentional failure evidence

These were deliberate local defects, tested one at a time with app dev
stopped. Correct code was restored before the next check.

## 1. Count items instead of kinds
Three tests failed:
- Three jackets on separate lines incorrectly received 10%.
- One jacket line with quantity three incorrectly received 10%.
- Jacket + Tent + Jacket incorrectly received 10% instead of 5%.

After restoring distinct-type counting: all 23 kit tests passed.
The first restore changed only the UTF-8 BOM; the exact committed file
was subsequently restored and verified.

## 2. Compare subtotal as text
Two tests failed:
- R300 incorrectly qualified against the R2500 threshold.
- The gift-card exclusion case also incorrectly qualified with a
  remaining qualifying merchandise subtotal of R300.

After restoring numeric comparison: all 48 shipping tests passed.

## 3. Ignore weightUnit
Four tests failed:
- 11 KILOGRAMS incorrectly qualified.
- 400 OUNCES incorrectly qualified.
- 23 POUNDS incorrectly qualified.
- Mixed 9 kg + 1000 g calculated 1009 g instead of 10000 g.

After restoring unit conversion: all 48 shipping tests passed.

## 4. Throw on bad configuration
Pending. Requires a controlled dev-store checkout, failed function-run
log, recorded customer outcome and restoration of the safe version.

The timestamped FAIL and RESTORED logs in this folder contain the
actual local test output. No checkout evidence is claimed here.
