## What this changes

<!-- One or two plain sentences. -->

## Source and values (for data changes)

- Agency and endpoint:
- Licence line shown to readers:
- Values compared with the agency's own page (at least three, one large and one near zero):
  <!-- station, value, link to the agency page -->

## Checklist

- [ ] The endpoint answers today with no key, and I checked the fields and units against the agency
- [ ] Missing values are `null` and shown as "no data", never zero
- [ ] Every level names its vertical reference; each chart holds one unit and one datum
- [ ] Estimates, models, forecasts and provisional data are labelled
- [ ] Time and time zone checked (UTC in the data)
- [ ] A layer build makes about five upstream requests at most, with no per-station loops
- [ ] Route parameters are checked against a strict pattern; nothing from the browser becomes a URL
- [ ] Cache keys are fixed; the time to live is sensible
- [ ] No keys, contact details or personal information anywhere
- [ ] Python scripts were run against the live service and print real values
- [ ] Looked at on a 360 px wide phone and on a wide screen, in light and dark
- [ ] `npm run gate` passes
