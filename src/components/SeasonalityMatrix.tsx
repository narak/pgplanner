/**
 * SeasonalityMatrix — the core analytical grid component.
 *
 * Displays a dense, spreadsheet-like table where:
 * - Rows = flying destinations
 * - Columns = calendar months (January through December)
 * - Each cell shows a numerical value with a heatmap background
 *
 * Supports:
 * - All four analytical modes (activity, seasonal, xc-potential, consistency)
 * - Three color normalization modes (global, row-relative, column-relative)
 * - Multi-column sorting with TanStack Table
 * - Virtualized rows with TanStack Virtual
 * - Frozen destination/country columns
 * - Resizable columns
 * - Sticky headers
 *
 * Visual design follows the premium, compact, data-first language:
 * restrained neutral surfaces, near-black accents, perceptually uniform
 * sequential heatmap palettes, compact filter controls.
 */

import { useMemo, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
  type ColumnResizeMode,
} from '@tanstack/react-table';
import { useQueries, type QueryClient } from '@tanstack/react-query';
import {
  Destination,
  MonthlyActivityData,
  FilterState,
  AnalyticalMode,
} from '@/types';
import {
  loadDestinations,
  loadMonthlyActivity,
  buildMatrixRows,
  buildMatrixColumns,
  applyFilters,
  sortRows,
} from '@/utils/matrix';
import {
  createSequentialScale,
  getTextColor,
  rowMinMax,
} from '@/utils/color';
import { MONTH_NAMES } from '@/types';
import { HeatmapLegend } from './HeatmapLegend';

interface SeasonalityMatrixProps {
  filters: FilterState;
  setFilters: (updater: Partial<FilterState> | ((prev: FilterState) => FilterState)) => void;
  queryClient: QueryClient;
}

/** Table data row type for TanStack Table. */
interface TableRowData {
  id: string;
  name: string;
  countryCode: string;
  continent: string;
  totalFlights: number;
  yearRange: string;
  coverageYears: number;
  [key: string]: unknown;
}

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });

/**
 * SeasonalityMatrix component.
 *
 * Uses TanStack Query to load data, applies filters and sorting,
 * and renders a virtualized table with heatmap-styled month cells.
 */
export function SeasonalityMatrix({ filters, setFilters, queryClient }: SeasonalityMatrixProps) {
  // ─── Data loading ─────────────────────────────────────────────────────────

  const destinationsResult = queryClient.getQueryData<Destination[]>(['destinations']);
  const activityResult = queryClient.getQueryData<MonthlyActivityData>(['monthlyActivity']);

  // If data isn't cached yet, trigger the queries
  const queries = useQueries({
    queries: [
      {
        queryKey: ['destinations'],
        queryFn: loadDestinations,
        staleTime: 1000 * 60 * 60,
      },
      {
        queryKey: ['monthlyActivity'],
        queryFn: loadMonthlyActivity,
        staleTime: 1000 * 60 * 60,
      },
    ],
  });

  const destinations = destinationsResult ?? queries[0].data;
  const activity = activityResult ?? queries[1].data;

  const isLoading = !destinations || !activity;
  const error = queries[0].error || queries[1].error;

  // ─── Computed data ────────────────────────────────────────────────────────

  // Filter destinations
  const filteredDestinations = useMemo(() => {
    if (!destinations || !activity) return [];
    return applyFilters(destinations, activity, filters);
  }, [destinations, activity, filters]);

  // Build matrix rows for current analytical mode
  const matrixRows = useMemo(() => {
    if (filteredDestinations.length === 0 || !activity) return [];
    return buildMatrixRows(filteredDestinations, activity, filters.mode);
  }, [filteredDestinations, activity, filters.mode]);

  // Sort rows
  const sortedRows = useMemo(() => {
    return sortRows(matrixRows, filters.sortBy);
  }, [matrixRows, filters.sortBy]);

  // Build columns (for min/max computation)
  const matrixColumns = useMemo(() => {
    return sortedRows.length > 0 ? buildMatrixColumns(sortedRows) : [];
  }, [sortedRows]);

  // ─── Table setup ─────────────────────────────────────────────────────────

  // Convert MatrixRow to table data
  const tableData: TableRowData[] = useMemo(() => {
    return sortedRows.map((row) => {
      const record: TableRowData = {
        id: row.destinationId,
        name: row.name,
        countryCode: row.countryCode,
        continent: row.continent,
        totalFlights: row.totalFlights,
        yearRange: `${row.yearRange[0]}–${row.yearRange[1]}`,
        coverageYears: row.coverageYears,
      };
      row.cells.forEach((cell, i) => {
        record[`m${i}`] = cell ? cell.value : 0;
      });
      return record;
    });
  }, [sortedRows]);

  // Define columns for TanStack Table
  const columns: ColumnDef<TableRowData>[] = useMemo(() => {
    const cols: ColumnDef<TableRowData>[] = [
      {
         accessorKey: 'name',
         header: 'Destination',
         cell: ({ row }) => {
           const { id, name, countryCode } = row.original;
           const country = /^[A-Z]{2}$/i.test(countryCode) ? countryNames.of(countryCode) : countryCode;
           const title = `${[name, country].filter(Boolean).join(', ')} — Open site on XCAtlas`;
           return (
             <a href={`https://xcatlas.org/#spot=${encodeURIComponent(id)}`}
               target="_blank" rel="noopener noreferrer" title={title} aria-label={title}
               className="hover:underline focus-visible:underline">
               {name}
             </a>
           );
         },
        enableSorting: true,
        size: 200,
      },
      {
        accessorKey: 'countryCode',
        header: 'Country',
        enableSorting: true,
        size: 80,
      },
      {
        accessorKey: 'continent',
        header: 'Continent',
        enableSorting: true,
        size: 80,
      },
      {
        accessorKey: 'totalFlights',
        header: 'Total',
        enableSorting: true,
        size: 90,
        cell: (info) => {
          const val = Number(info.getValue());
          return formatActivity(val);
        },
      },
      {
        accessorKey: 'yearRange',
        header: 'Years',
        enableSorting: true,
        size: 90,
      },
    ];

    // Add month columns based on visibleMonths
    for (const monthIdx of filters.visibleMonths) {
      cols.push({
        accessorKey: `m${monthIdx}`,
        header: MONTH_NAMES[monthIdx],
        enableSorting: true,
        size: 72,
      });
    }

    return cols;
  }, [filters.visibleMonths]);

  const table = useReactTable({
    data: tableData,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualSorting: true,
    state: {
      sorting: filters.sortBy,
    },
    onSortingChange: (updater) => {
      const nextSorting = typeof updater === 'function'
        ? updater(filters.sortBy)
        : updater;
      const sortBy = nextSorting.map((s) => ({
        id: s.id,
        desc: s.desc,
      }));
      setFilters((prev) => ({ ...prev, sortBy }));
    },
    enableSorting: true,
    enableMultiSort: true,
    columnResizeMode: 'onChange' as ColumnResizeMode,
    enableHiding: false,
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const rows = table.getRowModel().rows;
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 36,
    overscan: 10,
  });
  const visibleRows = virtualizer.getVirtualItems();
  const topSpace = visibleRows[0]?.start ?? 0;
  const bottomSpace = virtualizer.getTotalSize() - (visibleRows.at(-1)?.end ?? 0);

  // ─── Color setup ─────────────────────────────────────────────────────────

  const colorFn = useMemo(() => createSequentialScale(), []);

  // Compute global min/max for color normalization
  const globalMinMax = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const row of sortedRows) {
      for (const cell of row.cells) {
        if (cell && cell.hasData && cell.value > 0) {
          min = Math.min(min, cell.value);
          max = Math.max(max, cell.value);
        }
      }
    }
    return [min === Infinity ? 0 : min, max === -Infinity ? 0 : max];
  }, [sortedRows]);

  // ─── Render helpers ───────────────────────────────────────────────────────

  /**
   * Get the cell render data for a month cell based on normalization mode.
   */
  function getMonthCellData(
    rowIndex: number,
    monthIdx: number,
  ): { bg?: string; textClass: string; value: string; style?: { backgroundColor: string; color: string } } {
    const row = sortedRows[rowIndex];
    if (!row) {
      return { textClass: 'text-surface-800', value: '' };
    }

    const cell = row.cells[monthIdx];
    if (!cell || !cell.hasData) {
      // Missing data — distinct dark background
      return { bg: 'bg-surface-850/50', textClass: 'text-surface-800', value: '' };
    }

    if (cell.value === 0) {
      return { bg: 'bg-surface-800', textClass: 'text-surface-600', value: formatCellValue(0, filters.mode) };
    }

    // Normalize based on color normalization mode
    let t: number;

    if (filters.colorNorm === 'global') {
      const [gMin, gMax] = globalMinMax;
      t = gMax > gMin ? (cell.value - gMin) / (gMax - gMin) : 0;
    } else if (filters.colorNorm === 'row') {
      const [rMin, rMax] = rowMinMax(row);
      t = rMax > rMin ? (cell.value - rMin) / (rMax - rMin) : 0;
    } else {
      // column
      const colData = matrixColumns[monthIdx];
      t = colData.max > colData.min ? (cell.value - colData.min) / (colData.max - colData.min) : 0;
    }

    const normalizedT = Math.max(0, Math.min(1, t));
    const bgColor = colorFn(normalizedT);

    return {
      textClass: 'text-surface-100',
      value: formatCellValue(cell.value, filters.mode),
      style: { backgroundColor: bgColor, color: getTextColor(bgColor) },
    };
  }

  // ─── Loading and error states ────────────────────────────────────────────

  if (isLoading && !error) {
    return (
      <div className="h-full flex items-center justify-center text-surface-600">
        <div className="flex items-center gap-3">
          <div className="w-4 h-4 border-2 border-t-accent-DEFAULT border-b-transparent rounded-full animate-spin" />
          <span className="text-xs font-mono">Loading datasets…</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center text-data-danger">
        <p className="text-xs">Error: {String(error)}</p>
      </div>
    );
  }

  // ─── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="flex h-full flex-col">
      <div className="matrix-toolbar">
        <HeatmapLegend rows={matrixRows} mode={filters.mode} colorNorm={filters.colorNorm} />
        <p className="result-count"><strong>{rows.length.toLocaleString()}</strong> destinations</p>
      </div>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
      <table aria-label="Destination seasonality" className="matrix border-collapse w-full text-xs">
        <thead className="sticky top-0 z-10">
          {table.getHeaderGroups().map((headerGroup) => (
            <tr
              key={headerGroup.id}
              className="bg-surface-900/50 border-b border-border"
            >
              {headerGroup.headers.map((header) => {
                const isSorted = header.column.getIsSorted();
                const sortIcon = isSorted === 'asc' ? ' ↑' : isSorted === 'desc' ? ' ↓' : '';

                return (
                  <th
                    key={header.id}
                     style={{ width: header.getSize() }}
                     aria-sort={isSorted ? (isSorted === 'asc' ? 'ascending' : 'descending') : undefined}
                    className="text-left font-mono font-medium text-surface-500 uppercase tracking-wider cursor-pointer select-none hover:text-surface-300 transition-colors"
                  >
                    <button type="button" onClick={header.column.getToggleSortingHandler()}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                    {sortIcon}
                    </button>
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {topSpace > 0 && <tr aria-hidden="true" style={{ height: topSpace }}><td colSpan={columns.length} /></tr>}
          {rows.length ? (
            visibleRows.map((item) => {
              const row = rows[item.index];

              return (
                <tr
                   key={row.id}
                   style={{ height: item.size }}
                  className="hover:bg-surface-900/30 transition-colors border-b border-border/30"
                >
                  {row.getVisibleCells().map((cell, colIdx) => {
                    const colId = cell.column.id;

                    // Special handling for month columns (heatmap cells)
                    if (colId.startsWith('m')) {
                      const monthIdx = parseInt(colId.slice(1), 10);
                      const monthData = getMonthCellData(row.index, monthIdx);

                      const tdClassName = `
                        text-center font-mono text-xs
                        ${monthData.bg || ''}
                        ${monthData.textClass}
                      `;

                      return (
                        <td
                          key={cell.id}
                          className={tdClassName}
                          style={monthData.style}
                        >
                          {monthData.value}
                        </td>
                      );
                    }

                    // Regular columns
                    const className = colIdx === 0
                      ? 'sticky left-0 bg-surface-950/50 font-mono text-xs text-surface-300 overflow-hidden text-ellipsis whitespace-nowrap'
                      : 'font-mono text-xs text-surface-400';

                    return (
                      <td key={cell.id} className={className}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              );
            })
          ) : (
            <tr>
              <td
                colSpan={filters.visibleMonths.length + 5}
                className="h-24 text-center text-surface-600 font-mono text-xs"
              >
                No destinations match current filters
              </td>
            </tr>
          )}
          {bottomSpace > 0 && <tr aria-hidden="true" style={{ height: bottomSpace }}><td colSpan={columns.length} /></tr>}
        </tbody>
      </table>
      </div>
    </div>
  );
}

// ─── Formatting helpers ────────────────────────────────────────────────────

function formatActivity(value: number): string {
  if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
  if (value >= 1e3) return `${Math.round(value / 1e3)}k`;
  return Math.round(value).toString();
}

function formatCellValue(value: number, mode: AnalyticalMode): string {
  switch (mode) {
    case 'activity':
      return formatActivity(value);
    case 'seasonal':
      return `${value.toFixed(1)}%`;
    case 'xc-potential':
      return value >= 1e6 ? `${(value / 1e6).toFixed(1)}M` : `${value.toFixed(0)}`;
    case 'consistency':
      return `${value.toFixed(1)}%`;
    default:
      return String(Math.round(value));
  }
}
