import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpenCheck,
  Building2,
  ChevronDown,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Menu,
  RotateCcw,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { DatasetModal } from './components/DatasetModal';
import { DepartmentDeepDive } from './components/DepartmentDeepDive';
import { EmployeeRiskExplorer } from './components/EmployeeRiskExplorer';
import { ExecutiveStoryDesk } from './components/ExecutiveStoryDesk';
import { RetentionLab } from './components/RetentionLab';
import { BUILTIN_DATASETS, INITIAL_INITIATIVES } from './data/hrDataset';
import {
  DatasetOption,
  InitiativeStatus,
  RetentionInitiative,
} from './types/hr';
import {
  buildExecutiveNarrative,
  computeAttritionAssociations,
  computeCompanyMetrics,
  computeDepartmentSummaries,
  computeExitDrivers,
  computeMonthlySeries,
  parseSpreadsheetFile,
  ParsedCsvResult,
} from './utils/analytics';
import {
  exportBusinessStoryPdf,
  exportDepartmentSummaryCsv,
  exportFilteredEmployeesCsv,
  exportFilteredEmployeesExcel,
} from './utils/exporters';

type WorkspaceView = 'overview' | 'departments' | 'explorer' | 'retention';

const STORAGE_INITIATIVES_KEY = 'attritionlens_initiatives_v1';
const STORAGE_FLAGS_KEY = 'attritionlens_flagged_employees_v1';

export default function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [datasetModalOpen, setDatasetModalOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const directFileInputRef = useRef<HTMLInputElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const [datasets, setDatasets] = useState<DatasetOption[]>(BUILTIN_DATASETS);
  const [activeDatasetId, setActiveDatasetId] = useState<string>(BUILTIN_DATASETS[0].id);

  // Global cross-view filters
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [locationFilter, setLocationFilter] = useState<string>('All');
  const [levelFilter, setLevelFilter] = useState<string>('All');

  // Selected department inside Deep-Dive
  const [focusedDepartment, setFocusedDepartment] = useState<string>('Sales');
  const [prefillActionDept, setPrefillActionDept] = useState<string | null>(null);

  const [initiatives, setInitiatives] = useState<RetentionInitiative[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_INITIATIVES_KEY);
      if (saved) return JSON.parse(saved) as RetentionInitiative[];
    } catch {
      // fall back to defaults
    }
    return INITIAL_INITIATIVES;
  });

  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_FLAGS_KEY);
      if (saved) return new Set(JSON.parse(saved) as string[]);
    } catch {
      // ignore
    }
    return new Set<string>();
  });

  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_INITIATIVES_KEY, JSON.stringify(initiatives));
    } catch {
      // ignore
    }
  }, [initiatives]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FLAGS_KEY, JSON.stringify(Array.from(flaggedIds)));
    } catch {
      // ignore
    }
  }, [flaggedIds]);

  const activeDataset = useMemo(
    () => datasets.find((d) => d.id === activeDatasetId) ?? datasets[0],
    [datasets, activeDatasetId]
  );

  const filterOptions = useMemo(() => {
    const depts = Array.from(new Set(activeDataset.records.map((r) => r.department))).sort();
    const locations = Array.from(new Set(activeDataset.records.map((r) => r.location))).sort();
    const levels = Array.from(new Set(activeDataset.records.map((r) => r.level))).sort();
    return { depts, locations, levels };
  }, [activeDataset]);

  const filteredRecords = useMemo(() => {
    return activeDataset.records.filter((r) => {
      if (departmentFilter !== 'All' && r.department !== departmentFilter) return false;
      if (locationFilter !== 'All' && r.location !== locationFilter) return false;
      if (levelFilter !== 'All' && r.level !== levelFilter) return false;
      return true;
    });
  }, [activeDataset, departmentFilter, locationFilter, levelFilter]);

  const companyMetrics = useMemo(() => computeCompanyMetrics(filteredRecords), [filteredRecords]);
  const deptSummaries = useMemo(
    () => computeDepartmentSummaries(filteredRecords),
    [filteredRecords]
  );
  const monthlySeries = useMemo(() => computeMonthlySeries(filteredRecords), [filteredRecords]);
  const associations = useMemo(
    () => computeAttritionAssociations(filteredRecords, activeDataset.currencyUnit),
    [filteredRecords, activeDataset.currencyUnit]
  );
  const exitDrivers = useMemo(() => computeExitDrivers(filteredRecords), [filteredRecords]);

  const executiveStory = useMemo(
    () =>
      buildExecutiveNarrative(
        companyMetrics,
        deptSummaries,
        exitDrivers,
        associations,
        activeDataset.benchmarkRate,
        {
          department: departmentFilter,
          level: levelFilter,
          location: locationFilter,
        },
        activeDataset.currencyUnit
      ),
    [
      companyMetrics,
      deptSummaries,
      exitDrivers,
      associations,
      activeDataset.benchmarkRate,
      departmentFilter,
      levelFilter,
      locationFilter,
      activeDataset.currencyUnit,
    ]
  );

  const handleSelectDataset = (id: string) => {
    const ds = datasets.find((d) => d.id === id);
    setActiveDatasetId(id);
    setDepartmentFilter('All');
    setLocationFilter('All');
    setLevelFilter('All');
    setUploadError(null);
    if (ds) {
      const top = computeDepartmentSummaries(ds.records)[0];
      if (top) setFocusedDepartment(top.department);
    }
  };

  const handleImportCustomCsv = (name: string, parsed: ParsedCsvResult) => {
    const newId = `csv-${Date.now()}`;
    const newOption: DatasetOption = {
      id: newId,
      name,
      period: parsed.period,
      description: `Uploaded dataset (${parsed.records.length.toLocaleString()} employees analyzed).`,
      benchmarkRate: 15.0,
      currencyUnit: parsed.currencyUnit,
      isUploaded: true,
      records: parsed.records,
    };
    const topDept = computeDepartmentSummaries(parsed.records)[0]?.department;
    setDatasets((prev) => [newOption, ...prev]);
    setActiveDatasetId(newId);
    setDepartmentFilter('All');
    setLocationFilter('All');
    setLevelFilter('All');
    setUploadError(null);
    if (topDept) setFocusedDepartment(topDept);
    setActiveView('overview');
  };

  const handleDirectFileUpload = async (file: File) => {
    setUploadError(null);
    try {
      const parsed = await parseSpreadsheetFile(file);
      handleImportCustomCsv(file.name || 'Employee_Data.csv', parsed);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to parse CSV or Excel file.');
    }
  };

  const handleToggleFlag = (id: string) => {
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAddInitiative = (item: Omit<RetentionInitiative, 'id' | 'createdAt'>) => {
    const newItem: RetentionInitiative = {
      ...item,
      id: `init-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setInitiatives((prev) => [newItem, ...prev]);
  };

  const handleUpdateInitiativeStatus = (id: string, status: InitiativeStatus) => {
    setInitiatives((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)));
  };

  const handleDeleteInitiative = (id: string) => {
    setInitiatives((prev) => prev.filter((i) => i.id !== id));
  };

  useEffect(() => {
    if (!exportMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [exportMenuOpen]);

  const switchView = (view: WorkspaceView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInspectDepartment = (dept: string) => {
    setFocusedDepartment(dept);
    switchView('departments');
  };

  const handleOpenEmployeeExplorerForDept = (dept: string) => {
    setDepartmentFilter(dept);
    switchView('explorer');
  };

  const handleCreateActionForDepartment = (dept: string) => {
    setPrefillActionDept(dept);
    switchView('retention');
  };

  const currentFilters = {
    department: departmentFilter,
    level: levelFilter,
    location: locationFilter,
  };

  const handleExportFilteredCsv = () => {
    exportFilteredEmployeesCsv(filteredRecords, activeDataset.currencyUnit, currentFilters);
    setExportMenuOpen(false);
  };

  const handleExportFilteredExcel = () => {
    exportFilteredEmployeesExcel(
      filteredRecords,
      deptSummaries,
      companyMetrics,
      activeDataset.currencyUnit,
      currentFilters,
      activeDataset.name
    );
    setExportMenuOpen(false);
  };

  const handleExportStoryPdf = () => {
    exportBusinessStoryPdf({
      datasetName: activeDataset.name,
      period: activeDataset.period,
      filters: currentFilters,
      metrics: companyMetrics,
      story: executiveStory,
      departments: deptSummaries,
      exitDrivers,
      associations,
      benchmarkRate: activeDataset.benchmarkRate,
      currencyUnit: activeDataset.currencyUnit,
    });
    setExportMenuOpen(false);
  };

  const handleExportReport = () => {
    exportDepartmentSummaryCsv(deptSummaries, activeDataset.currencyUnit);
    setExportMenuOpen(false);
  };

  const navItems: { id: WorkspaceView; label: string; icon: React.ReactNode }[] = [
    {
      id: 'overview',
      label: 'Executive Story Desk',
      icon: <BarChart3 className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'departments',
      label: 'Department Deep-Dive',
      icon: <Building2 className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'explorer',
      label: 'Employee Risk Explorer',
      icon: <Users className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'retention',
      label: 'Retention Decision Lab',
      icon: <BookOpenCheck className="w-4 h-4 shrink-0" />,
    },
  ];

  const activeNavLabel = navItems.find((n) => n.id === activeView)?.label ?? 'Overview';
  const hasActiveFilters =
    departmentFilter !== 'All' || locationFilter !== 'All' || levelFilter !== 'All';

  const SidebarContent = (
    <div className="flex flex-col h-full justify-between p-5 bg-white border-r border-slate-200">
      <div className="space-y-6">
        <div className="px-2">
          <div className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            AttritionLens
          </div>
          <div className="text-xs text-slate-500 mt-0.5">HR Attrition Story Desk</div>
        </div>

        <nav className="space-y-1" aria-label="Workspace views">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchView(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-slate-100 px-2 space-y-2">
          <div className="text-[11px] font-semibold text-slate-400">
            {activeDataset.isUploaded ? 'Uploaded Dataset Active' : 'Built-In Sample Data'}
          </div>
          <div className="text-xs font-semibold text-slate-800 leading-snug">
            {activeDataset.name}
          </div>
          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
            {activeDataset.records.length.toLocaleString()} employees · {activeDataset.period}
          </div>
          <button
            type="button"
            onClick={() => {
              setDatasetModalOpen(true);
              setMobileMenuOpen(false);
            }}
            className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5 shrink-0" />
            Upload CSV / Excel
          </button>
        </div>
      </div>

      {/* HR Manager Profile Footer */}
      <div className="pt-4 border-t border-slate-100 flex items-center gap-3 px-1">
        {!avatarError ? (
          <img
            src="/src/assets/images/hr_director_avatar_1797011543570.jpg"
            alt="Elena Vance, VP People Operations"
            referrerPolicy="no-referrer"
            onError={() => setAvatarError(true)}
            className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
          />
        ) : (
          <div className="w-9 h-9 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            EV
          </div>
        )}
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 truncate">Elena Vance</div>
          <div className="text-[11px] text-slate-500 truncate">VP People Operations</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Hidden direct CSV / Excel file input */}
      <input
        ref={directFileInputRef}
        type="file"
        accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleDirectFileUpload(file);
            e.target.value = '';
          }
        }}
      />

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block lg:w-[260px] lg:fixed lg:inset-y-0 lg:left-0 z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Slide-Over Navigation */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-900/40"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 max-w-[85vw] h-full relative"
            onClick={(e) => e.stopPropagation()}
          >
            {SidebarContent}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-4 right-4 p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="lg:pl-[260px] flex flex-col min-h-screen">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 h-14 sm:h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="font-semibold text-slate-400 hidden sm:inline whitespace-nowrap">
                AttritionLens
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-bold text-slate-900 truncate whitespace-nowrap">
                {activeNavLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDatasetModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Upload CSV / Excel</span>
              <span className="sm:hidden">Upload</span>
            </button>

            {/* Export Menu */}
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={exportMenuOpen}
                onClick={() => setExportMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    exportMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {exportMenuOpen && (
                <div
                  role="menu"
                  aria-label="Export options"
                  className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40"
                >
                  <div className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400 border-b border-slate-100">
                    Filtered Scope ({filteredRecords.length.toLocaleString()} staff)
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleExportFilteredCsv}
                    className="w-full text-left px-3.5 py-2.5 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-blue-700 shrink-0" />
                    <div>
                      <div className="font-semibold text-slate-900">Filtered Data (.csv)</div>
                      <div className="text-[11px] text-slate-500">Download active employee rows</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleExportFilteredExcel}
                    className="w-full text-left px-3.5 py-2.5 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div>
                      <div className="font-semibold text-slate-900">Filtered Workbook (.xlsx)</div>
                      <div className="text-[11px] text-slate-500">Employees, KPIs &amp; dept sheets</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleExportStoryPdf}
                    className="w-full text-left px-3.5 py-2.5 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-red-700 shrink-0" />
                    <div>
                      <div className="font-semibold text-slate-900">Business Story (.pdf)</div>
                      <div className="text-[11px] text-slate-500">Context, Insight &amp; Actions PDF</div>
                    </div>
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleExportReport}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-600 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span>Department Summary (.csv)</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 max-w-[1320px] w-full mx-auto space-y-5 sm:space-y-6">
          {/* Mobile & Tablet Quick Navigation Strip (non-sticky to keep viewport open) */}
          <nav
            aria-label="Mobile workspace switcher"
            className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
          >
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchView(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {uploadError && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-xs flex items-center justify-between gap-3">
              <span>{uploadError}</span>
              <button
                type="button"
                onClick={() => setUploadError(null)}
                className="font-semibold hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Global Interactive Filters: Department, Job Level, Location */}
          <section
            aria-label="Workforce slice filters"
            className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 space-y-3"
          >
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:flex-wrap items-center gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2">
                  <label
                    htmlFor="filter-department"
                    className="text-xs font-semibold text-slate-500 whitespace-nowrap"
                  >
                    Department
                  </label>
                  <select
                    id="filter-department"
                    aria-label="Filter by department"
                    value={departmentFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDepartmentFilter(val);
                      if (val !== 'All') setFocusedDepartment(val);
                    }}
                    className={`w-full sm:w-auto px-3 py-2 sm:py-1.5 text-xs font-medium border rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer ${
                      departmentFilter !== 'All'
                        ? 'bg-blue-50/60 border-blue-600 text-blue-900'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <option value="All">All Departments</option>
                    {filterOptions.depts.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2">
                  <label
                    htmlFor="filter-level"
                    className="text-xs font-semibold text-slate-500 whitespace-nowrap"
                  >
                    Job Level
                  </label>
                  <select
                    id="filter-level"
                    aria-label="Filter by job level"
                    value={levelFilter}
                    onChange={(e) => setLevelFilter(e.target.value)}
                    className={`w-full sm:w-auto px-3 py-2 sm:py-1.5 text-xs font-medium border rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer ${
                      levelFilter !== 'All'
                        ? 'bg-blue-50/60 border-blue-600 text-blue-900'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <option value="All">All Job Levels</option>
                    {filterOptions.levels.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2">
                  <label
                    htmlFor="filter-location"
                    className="text-xs font-semibold text-slate-500 whitespace-nowrap"
                  >
                    Location
                  </label>
                  <select
                    id="filter-location"
                    aria-label="Filter by location"
                    value={locationFilter}
                    onChange={(e) => setLocationFilter(e.target.value)}
                    className={`w-full sm:w-auto px-3 py-2 sm:py-1.5 text-xs font-medium border rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer ${
                      locationFilter !== 'All'
                        ? 'bg-blue-50/60 border-blue-600 text-blue-900'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <option value="All">All Locations</option>
                    {filterOptions.locations.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setDepartmentFilter('All');
                      setLocationFilter('All');
                      setLevelFilter('All');
                    }}
                    className="inline-flex items-center justify-center sm:justify-start gap-1 px-2.5 py-2 sm:py-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Filters
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between xl:justify-end gap-3 text-xs text-slate-500 pt-2 xl:pt-0 border-t xl:border-t-0 border-slate-100 shrink-0">
                <span className="font-mono tabular-nums">
                  {filteredRecords.length.toLocaleString()} of{' '}
                  {activeDataset.records.length.toLocaleString()} employees · {activeDataset.period}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportFilteredCsv}
                    className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-slate-700 font-medium hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                  >
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={handleExportFilteredExcel}
                    className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-slate-700 font-medium hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                  >
                    Excel
                  </button>
                  <button
                    type="button"
                    onClick={handleExportStoryPdf}
                    className="px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100/70 whitespace-nowrap cursor-pointer"
                  >
                    Story PDF
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Active Workspace View */}
          {activeView === 'overview' && (
            <ExecutiveStoryDesk
              metrics={companyMetrics}
              story={executiveStory}
              departments={deptSummaries}
              monthlySeries={monthlySeries}
              associations={associations}
              exitDrivers={exitDrivers}
              benchmarkRate={activeDataset.benchmarkRate}
              currencyUnit={activeDataset.currencyUnit}
              onInspectDepartment={handleInspectDepartment}
              onOpenRiskExplorer={() => switchView('explorer')}
              onOpenRetentionLab={() => switchView('retention')}
              onExportPdf={handleExportStoryPdf}
            />
          )}

          {activeView === 'departments' && (
            <DepartmentDeepDive
              records={filteredRecords}
              departments={deptSummaries}
              selectedDepartment={focusedDepartment}
              onSelectDepartment={setFocusedDepartment}
              benchmarkRate={activeDataset.benchmarkRate}
              currencyUnit={activeDataset.currencyUnit}
              onOpenEmployeeExplorer={handleOpenEmployeeExplorerForDept}
              onCreateActionForDepartment={handleCreateActionForDepartment}
            />
          )}

          {activeView === 'explorer' && (
            <EmployeeRiskExplorer
              records={filteredRecords}
              currencyUnit={activeDataset.currencyUnit}
              flaggedIds={flaggedIds}
              onToggleFlag={handleToggleFlag}
              onCreateActionForDepartment={handleCreateActionForDepartment}
              onExportCsv={handleExportFilteredCsv}
              onExportExcel={handleExportFilteredExcel}
            />
          )}

          {activeView === 'retention' && (
            <RetentionLab
              records={filteredRecords}
              departments={filterOptions.depts}
              currencyUnit={activeDataset.currencyUnit}
              initiatives={initiatives}
              prefillDepartment={prefillActionDept}
              onClearPrefill={() => setPrefillActionDept(null)}
              onAddInitiative={handleAddInitiative}
              onUpdateStatus={handleUpdateInitiativeStatus}
              onDeleteInitiative={handleDeleteInitiative}
            />
          )}
        </main>

        {/* Quiet Footer */}
        <footer className="px-4 sm:px-6 lg:px-8 py-5 max-w-[1320px] w-full mx-auto border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>AttritionLens · HR Attrition Story Desk</span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setDatasetModalOpen(true)}
              className="hover:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              Upload CSV / Excel
            </button>
            <button
              type="button"
              onClick={handleExportFilteredCsv}
              className="hover:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              Download Filtered CSV
            </button>
            <button
              type="button"
              onClick={handleExportFilteredExcel}
              className="hover:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              Download Filtered Excel
            </button>
            <button
              type="button"
              onClick={handleExportStoryPdf}
              className="hover:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              Export Story PDF
            </button>
          </div>
        </footer>
      </div>

      {/* Dataset & CSV Modal */}
      <DatasetModal
        isOpen={datasetModalOpen}
        onClose={() => setDatasetModalOpen(false)}
        datasets={datasets}
        activeDatasetId={activeDatasetId}
        onSelectDataset={handleSelectDataset}
        onImportCustomCsv={handleImportCustomCsv}
      />
    </div>
  );
}
