import React, { useState } from 'react';
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { SAMPLE_CSV_TEMPLATE } from '../data/hrDataset';
import { DatasetOption } from '../types/hr';
import {
  downloadTextFile,
  parseCsvToEmployees,
  parseSpreadsheetFile,
  ParsedCsvResult,
} from '../utils/analytics';

interface DatasetModalProps {
  isOpen: boolean;
  onClose: () => void;
  datasets: DatasetOption[];
  activeDatasetId: string;
  onSelectDataset: (id: string) => void;
  onImportCustomCsv: (name: string, parsed: ParsedCsvResult) => void;
}

export const DatasetModal: React.FC<DatasetModalProps> = ({
  isOpen,
  onClose,
  datasets,
  activeDatasetId,
  onSelectDataset,
  onImportCustomCsv,
}) => {
  const [error, setError] = useState<string | null>(null);
  const [loadingAttached, setLoadingAttached] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  if (!isOpen) return null;

  const processCsvText = (name: string, text: string) => {
    setError(null);
    try {
      const parsed = parseCsvToEmployees(text);
      onImportCustomCsv(name, parsed);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse CSV file.');
    }
  };

  const handleFile = async (file: File) => {
    setError(null);
    try {
      const parsed = await parseSpreadsheetFile(file);
      const cleanName = file.name || 'Employee_Data.csv';
      onImportCustomCsv(cleanName, parsed);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse CSV or Excel file.');
    }
  };

  const handleLoadProvidedCsv = async () => {
    setError(null);
    setLoadingAttached(true);
    try {
      const res = await fetch('/assets/aistudio/Employee_Data_44ac881b.csv');
      if (!res.ok) {
        throw new Error('Could not load the attached Employee_Data.csv file.');
      }
      const text = await res.text();
      processCsvText('Employee_Data.csv', text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Employee_Data.csv.');
    } finally {
      setLoadingAttached(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white border border-slate-200 rounded-xl p-6 space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Upload Employee_Data.csv or Switch Dataset"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Upload Employee Data (CSV / Excel) &amp; Datasets
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload a <span className="font-mono text-slate-700">.csv</span>,{' '}
              <span className="font-mono text-slate-700">.xlsx</span>, or{' '}
              <span className="font-mono text-slate-700">.xls</span> workbook to analyze your
              workforce exclusively, or switch to the built-in sample dataset.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Upload CSV Dropzone */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">
              Upload CSV or Excel File
            </span>
            <button
              type="button"
              onClick={() =>
                downloadTextFile('Employee_Data_Template.csv', SAMPLE_CSV_TEMPLATE)
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV Template
            </button>
          </div>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFile(file);
            }}
            className={`flex flex-col items-center justify-center p-6 border border-dashed rounded-xl transition-colors cursor-pointer text-center ${
              dragOver
                ? 'border-blue-600 bg-blue-50/70'
                : 'border-slate-300 bg-slate-50 hover:bg-slate-100/70'
            }`}
          >
            <FileSpreadsheet className="w-7 h-7 text-blue-700 mb-2" />
            <span className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              Drop CSV or Excel file here or click to browse
            </span>
            <span className="text-[11px] text-slate-500 mt-1 max-w-md">
              Supports .csv, .xlsx, and .xls files with Employee_ID, Department, Job_Level,
              Tenure_Years, Annual_CTC_Lakh / Salary, Attrition, Exit_Date, and survey columns.
            </span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleFile(file);
                  e.target.value = '';
                }
              }}
            />
          </label>

          {/* Direct 1-Click Load of Provided Attachment */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-blue-50/70 border border-blue-200">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Provided Attachment: Employee_Data.csv
              </div>
              <div className="text-[11px] text-slate-600">
                Load the attached 1,200-employee workforce CSV directly for instant analysis.
              </div>
            </div>
            <button
              type="button"
              disabled={loadingAttached}
              onClick={handleLoadProvidedCsv}
              className="px-3.5 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loadingAttached ? 'Processing...' : 'Load Employee_Data.csv'}
            </button>
          </div>

          {error && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        {/* Loaded & Built-in Datasets */}
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="text-xs font-semibold text-slate-700">Available Datasets</div>
          {datasets.map((ds) => {
            const active = ds.id === activeDatasetId;
            return (
              <button
                key={ds.id}
                type="button"
                onClick={() => {
                  onSelectDataset(ds.id);
                  onClose();
                }}
                className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{ds.name}</span>
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      active ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {ds.records.length.toLocaleString()} staff · {ds.period}
                  </span>
                </div>
                <p className={`text-xs mt-1 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  {ds.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
