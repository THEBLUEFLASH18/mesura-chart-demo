# Mesura · Size chart comparison

A shopper wears a medium from one store. Another store uses centimeters and calls the same range a large. Mesura compares the body measurements behind those labels and shows how much of the original range each candidate covers.

![Mesura compares a reference medium in inches with a target large in centimeters](docs/walkthrough.png)

This standalone demo adapts the chart normalization and matching logic from Mesura. All samples are fictional. The comparison runs in your browser with no external services, API keys or package installation.

## Run locally

From this directory, start a static server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://127.0.0.1:8000/). Serving the page over HTTP lets the browser load JavaScript modules.

## Try three decisions

| Action | Expected result |
| --- | --- |
| Start with **Tops** and **M**. | The reference chest range of 38–40 in converts to 96.52–101.6 cm. Studio Vale L spans 96–102 cm and covers the full reference range. |
| Select **Edit chart** and **Try missing units**. | The previous result clears. The editor requests a measurement and unit. Choose **Restore sample** to recover. |
| Replace the chart with the table below while **M** is selected. | The reference spans two equally good candidates. The tool asks for review instead of breaking the tie by row order. |

```text
Size|Chest (in)
S|37–39
L|39–41
```

Switch between **Tops**, **Bottoms** and **Shoes** to compare chest, waist and foot length. Edits stay in memory for each category until you reset or reload the page.

## How it works

1. **Parse.** [fit.mjs](fit.mjs) accepts pipe- or tab-separated tables with labels down the left or across the top. The header must specify one measurement and either `cm` or `in`. The parser rejects duplicate labels, reversed ranges, missing units and malformed rows.
2. **Normalize.** Convert both charts to inches using 2.54 cm per inch. Single measurements use a small tolerance of ±0.05 in for foot length or ±0.5 of the supplied unit for chest and waist.
3. **Rank.** Keep only ranges with positive overlap. Score each by subtracting 5% of the distance between range centers from the overlap width. Equal best scores and disjoint ranges require human review.
4. **Explain.** [app.mjs](app.mjs) plots all target ranges on a common axis. The shaded area marks the known range. Coverage equals shared width divided by reference width. A value of 100% means full containment, with no guarantee of garment fit.

## Tests

With Node.js 20 or newer, run the comparison tests directly.

```sh
node --test fit.test.mjs
```

The [test suite](fit.test.mjs) covers units, table orientation, fractions, decimal commas, category mismatches, edge contact, tied scores, range validation and input limits.

## Scope and tradeoffs

- The public demo starts with a structured chart. Live web extraction, model inference, user accounts and purchase histories are outside its scope.
- Compare compatible body charts for the same sizing population. Garment dimensions, stretch, construction and fit preferences can change the actual choice.
- Each table accepts 2–12 sizes and up to 8,000 characters. Explicit units make the result auditable. A human should verify any unfamiliar source before using it.
- The ranking rule is a heuristic. A production evaluation would measure returns and reviewer corrections against a consented set of actual purchases.
