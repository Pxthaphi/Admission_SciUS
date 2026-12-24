"use client";

import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getFilteredRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useEffect, useState } from "react";
import { Search, ChevronLeft, ChevronRight, Inbox } from "lucide-react";

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  searchPlaceholder?: string;
  searchKey?: string;
  /** Extra controls shown to the right of the search box. */
  toolbar?: React.ReactNode;
  /** Value of a filter applied to `data` by the page. The table goes back to page 1 when it changes. */
  filterValue?: string;
  /** Live state for cells, read as `table.options.meta`. Lets `columns` stay stable (memoized)
      so cells holding inputs are not remounted, and do not lose focus, on every keystroke. */
  meta?: Record<string, unknown>;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  searchPlaceholder = "ค้นหา...",
  toolbar,
  filterValue,
  meta,
}: DataTableProps<TData, TValue>) {
  const [globalFilter, setGlobalFilter] = useState("");

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    state: { globalFilter },
    onGlobalFilterChange: (v) => {
      setGlobalFilter(v);
      table.setPageIndex(0);
    },
    initialState: { pagination: { pageSize: 20 } },
    // Keep the page when rows are edited in place; a new search goes back to page 1 above.
    autoResetPageIndex: false,
    meta,
  });

  // Rows removed from the last page: step back to a page that still has rows.
  const pageCount = table.getPageCount();
  const currentPage = table.getState().pagination.pageIndex;
  useEffect(() => {
    if (pageCount > 0 && currentPage >= pageCount) table.setPageIndex(pageCount - 1);
  }, [pageCount, currentPage, table]);

  useEffect(() => {
    table.setPageIndex(0);
  }, [filterValue, table]);

  const rows = table.getRowModel().rows;
  const filtered = table.getFilteredRowModel().rows.length;
  const { pageIndex, pageSize } = table.getState().pagination;
  const from = filtered === 0 ? 0 : pageIndex * pageSize + 1;
  const to = Math.min(filtered, (pageIndex + 1) * pageSize);

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-stone-100 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="field-wrap w-full sm:max-w-xs">
          <Search className="field-icon" aria-hidden />
          <input
            type="search"
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            value={globalFilter}
            onChange={(e) => table.setGlobalFilter(e.target.value)}
            className="field field-sm"
          />
        </div>
        <div className="flex items-center gap-3">
          {toolbar}
          <span className="whitespace-nowrap text-sm text-stone-400">ทั้งหมด {filtered.toLocaleString("th-TH")} รายการ</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="tbl">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th key={header.id}>
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((row) => (
                <tr key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="!py-16 text-center">
                  <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-400">
                    <Inbox className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="font-bold text-stone-700">ไม่พบข้อมูล</span>
                  {globalFilter && <span className="block text-sm text-stone-400">ลองค้นหาด้วยคำอื่น</span>}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {table.getPageCount() > 1 && (
        <div className="flex items-center justify-between gap-3 border-t border-stone-100 px-4 py-3">
          <p className="text-sm text-stone-500">
            {from}–{to} จาก {filtered.toLocaleString("th-TH")}
          </p>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="หน้าก่อนหน้า" className="icon-btn">
              <ChevronLeft />
            </button>
            <span className="min-w-16 text-center text-sm tabular-nums text-stone-600">
              {pageIndex + 1} / {table.getPageCount()}
            </span>
            <button type="button" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="หน้าถัดไป" className="icon-btn">
              <ChevronRight />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
