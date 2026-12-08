# Architecture and UI scope revision

The application is primarily an analytical data exploration tool, not a geographic mapping application.

This revision overrides any previous requirements for a map-first interface.

## 1. Simplify the technology stack

Use:

- React, TypeScript and Vite.
- TanStack Table for the analytical grid.
- TanStack Virtual for row virtualization, if needed.
- TanStack Query for asynchronous data loading, where appropriate.
- Apache ECharts for detailed statistical charts.
- Node.js with TypeScript for data ingestion.
- DuckDB or SQLite for preprocessing, only if beneficial.
- Vitest and Playwright for testing.

Remove MapLibre, deck.gl, geographic tile infrastructure and map-specific dependencies.

Prefer static deployment with preprocessed analytical data.

## 2. Primary interface: seasonality matrix

Build a dense, spreadsheet-like analytical grid.

Rows represent flying destinations. Columns represent the twelve calendar months.

Each cell contains a numerical value and a color representing its magnitude.

Support all four previously defined analytical modes:

1. Recorded flight activity.
2. Relative seasonal strength.
3. Historical XC potential.
4. Historical activity consistency.

Switching modes must update the entire grid immediately.

## 3. Data exploration capabilities

Provide:

- Sortable columns, including individual months.
- Multi-column sorting.
- Global text search.
- Column visibility controls.
- Expandable hierarchical rows.
- Frozen destination and country columns.
- Sticky column headers.
- Virtualized rows where necessary.
- Resizable columns.
- CSV export of filtered results.
- Persistent filter and sorting state in the URL.
- Ability to pin selected destinations.
- A clear distinction between missing data and zero recorded activity.

Support geographical grouping by continent, country and individual launch site.

Optionally implement geographic clustering into flying regions using coordinates. Do not assume nearby launches are necessarily accessible from the same travel base. Treat automated clusters as provisional geographical groups.

## 4. Analytical filters

Provide filters for:

- Continent.
- Country.
- Region.
- Historical year range.
- Minimum total recorded flights.
- Minimum average monthly activity.
- Minimum historical coverage.
- Minimum historical XC potential.
- Minimum year-over-year consistency.
- Selected calendar month.
- Selected consecutive range of calendar months.

Support combining multiple filters using AND logic.

Display active filters clearly and allow users to reset them individually.

## 5. Heatmap color normalization

Support three normalization modes:

### Global scale

All cells use a common color scale. This enables absolute comparisons across destinations.

### Row-relative scale

Each destination is normalized against its own twelve-month profile. This highlights its seasonal peaks independently of overall popularity.

### Column-relative scale

Each month is normalized across eligible destinations. This highlights destinations that perform particularly well during that month.

Support linear, logarithmic and percentile-based scales where statistically appropriate.

Provide a visible color legend and clearly identify the currently selected normalization method.

Do not allow missing values to appear equivalent to low values.

## 6. Month-focused discovery

Provide an alternative ranked-list view optimized for answering questions such as "Where should I fly in March?"

The user selects a month or range of months and a historical analysis period.

Display destinations ranked by the selected metric.

For each destination display:

- Average recorded monthly flights.
- Relative seasonal strength.
- Historical XC potential.
- Year-over-year consistency.
- Eligible years.
- Data confidence indicators.

Allow sorting by any available metric.

For multi-month selections, define and document aggregation rules. Do not silently average incompatible statistics.

## 7. Destination detail panel

Selecting a destination opens a side panel containing:

- Monthly seasonal profile.
- Year-by-month activity heatmap.
- Annual activity trends.
- Historical monthly XC maxima.
- Annual flight distance distributions.
- Historical coverage and data-quality information.
- Original source links.

Support stepping through destinations without losing the current filtering context.

## 8. Destination comparison

Allow users to pin and compare up to six destinations.

Display aligned monthly heatmaps and charts using shared scales.

Comparison must support all four analytical modes and the selected historical period.

## 9. Visual design

Create a premium, compact, data-first application inspired by professional scientific and financial research tools.

Prioritize:

- A clean, high-density analytical grid.
- Restrained neutral surfaces.
- Near-black accents.
- Refined sans-serif typography.
- Perceptually uniform sequential heatmap palettes.
- Minimal decorative styling.
- Compact filter controls.
- Fast keyboard-driven interactions.
- Clear numerical labels and accessible color contrast.

Avoid generic dashboard cards, oversized headings, gratuitous gradients and unnecessary navigation.

The application should feel like a specialized research instrument.

## 10. Performance and correctness

Preprocess raw XCAtlas records into compact typed datasets suitable for client-side filtering and aggregation.

Target near-instant changes to filters, sorting, historical year ranges and visualization modes.

Do not fetch individual site files on every interaction.

Retain the statistical integrity, data ingestion, attribution, testing and documentation requirements from the original prompt.

The initial implementation must not include a geographic map, live weather, travel booking or flyable-day prediction.
