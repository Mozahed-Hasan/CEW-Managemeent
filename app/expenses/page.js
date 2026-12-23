"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import TopPageNav from "@/lib/TopPageNav";
import * as XLSX from "xlsx-js-style";
import { exportReportToPdf, aoaToPdfSheet } from "@/lib/pdfExport";
import {
  batchTranslateTable,
  toBengaliDigits,
  toBengaliCurrency,
  translatePeriodLabel,
  applyExcelStyles,
  BN_MONTHS,
  BN_DAYS,
  BN_TERMS,
} from "@/lib/translator";
import {
  HomeIcon,
  UploadIcon,
  FileTextIcon,
  FolderIcon,
  CheckIcon,
  XIcon,
  TrashIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EditIcon,
  BarChartIcon,
  PlusIcon,
} from "@/lib/icons";
import { getClientCache, setClientCache } from "@/lib/clientCache";

const CATEGORIES = [
  "General",
  "Bank Deposit",
  "Supplier Payment (Raw Materials)",
  "Carrying Charge (In)",
  "Carrying Charge (Out)",
  "Company Own Withdrawal",
  "Debt Payment",
  "Company Bank Deposit",
  "Farm",
  "Salary",
  "Overtime",
  "Fuel",
  "Hardware",
  "Repairing Materials",
  "Mechanic Fee",
  "Bazar",
  "Others",
];

const CAT_COLORS = {
  "Salary": "#8b5cf6",
  "Overtime": "#a855f7",
  "General": "#3b82f6",
  "Supplier Payment (Raw Materials)": "#0284c7",
  "Carrying Charge (In)": "#06b6d4",
  "Carrying Charge (Out)": "#0d9488",
  "Bank Deposit": "#10b981",
  "Company Bank Deposit": "#059669",
  "Company Own Withdrawal": "#f59e0b",
  "Debt Payment": "#d97706",
  "Farm": "#84cc16",
  "Fuel": "#f97316",
  "Hardware": "#ef4444",
  "Repairing Materials": "#ec4899",
  "Mechanic Fee": "#f43f5e",
  "Bazar": "#14b8a6",
  "Others": "#64748b",
  "Other": "#64748b",
};

const FALLBACK_PALETTE = [
  "#8b5cf6", "#3b82f6", "#06b6d4", "#10b981", "#f59e0b",
  "#f97316", "#ef4444", "#ec4899", "#14b8a6", "#6366f1",
  "#84cc16", "#0284c7", "#d97706", "#64748b"
];

function getCatColor(cat, idx = 0) {
  return CAT_COLORS[cat] || FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length];
}

const DEFAULT_STAFF = [
  "Ikram",
  "Jony",
  "Sohel",
  "Akter",
  "Shahim",
  "Juwel Office",
  "Ganesh",
  "Shamim Accounts",
  "Sujon",
  "Khala",
  "Babu",
  "Rakibul Guard",
  "Fajlur Rahman",
  "Ibrahim",
  "Aslam",
  "Atik Khamar",
  "Foyej Mollah",
  "Alamgir",
  "Liyon Laser",
  "Sohag Khamar",
  "Sourab",
  "Samadul Islam",
  "Shafiq",
  "Fahim",
  "Md Hasan",
  "Mujahid",
  "Sujan Gril",
  "Milan Driver",
  "Suvash",
  "Suman Grill",
  "Kamrul",
  "Paint Dulal",
  "Rajon",
];
const METHODS = ["Cash", "Bank", "bKash", "Nagad", "Cheque", "Other"];
const POPULAR_BANKS = [
  "Islami Bank Bangladesh",
  "The City Bank",
  "BRAC Bank",
  "Dutch-Bangla Bank (DBBL)",
  "Sonali Bank",
  "Eastern Bank (EBL)",
  "Pubali Bank",
  "Dhaka Bank",
  "Prime Bank",
  "Mutual Trust Bank (MTB)",
  "Bank Asia",
  "United Commercial Bank (UCB)",
  "Southeast Bank",
  "Janata Bank",
  "Agrani Bank",
  "Rupali Bank",
  "Al-Arafah Islami Bank",
  "Social Islami Bank (SIBL)",
  "Shahjalal Islami Bank",
  "EXIM Bank",
  "First Security Islami Bank (FSIB)",
  "Trust Bank",
  "NCC Bank",
  "National Bank",
  "The Premier Bank",
  "Mercantile Bank",
  "ONE Bank",
  "Jamuna Bank",
  "IFIC Bank",
  "Standard Bank",
  "AB Bank",
  "Uttara Bank",
  "Standard Chartered Bank",
  "HSBC",
  "Community Bank Bangladesh",
  "Midland Bank",
  "Meghna Bank",
  "South Bangla Agriculture & Commerce (SBAC) Bank",
  "NRB Bank",
  "NRBC Bank",
  "Modhumoti Bank",
  "Global Islami Bank",
  "Union Bank",
  "Shimanto Bank",
  "Bengal Commercial Bank",
  "Citizens Bank",
  "BASIC Bank",
  "Bangladesh Krishi Bank (BKB)",
  "Rajshahi Krishi Unnayan Bank (RAKUB)",
  "Bangladesh Development Bank (BDBL)",
  "Probashi Kallyan Bank",
  "Commercial Bank of Ceylon",
  "State Bank of India (SBI)",
  "Citibank N.A.",
  "Woori Bank",
  "Bank Alfalah",
  "ICB Islamic Bank",
  "bKash",
  "Nagad",
  "Rocket",
];
const MODES = [
  { key: "day", label: "Daily" },
  { key: "week", label: "Weekly" },
  { key: "month", label: "Monthly" },
  { key: "year", label: "Yearly" },
  { key: "all", label: "All" },
];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const isDepositCategory = (cat) => {
  if (!cat) return false;
  const c = String(cat).trim().toLowerCase();
  return c === "bank deposit" || c === "company bank deposit";
};

const pad = (n) => String(n).padStart(2, "0");
const toStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromStr = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const today = () => toStr(new Date());
const addDays = (s, n) => {
  const d = fromStr(s);
  d.setDate(d.getDate() + n);
  return toStr(d);
};
// Week runs Saturday -> Friday
const weekStart = (s) => {
  const d = fromStr(s || today());
  const daysSinceSat = (d.getDay() + 1) % 7;
  return addDays(toStr(d), -daysSinceSat);
};
const fmt = (n) =>
  Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const prettyDate = (s) => {
  if (!s) return "";
  const parts = s.split("-");
  if (parts.length !== 3) return s;
  const [y, m, d] = parts.map(Number);
  const dt = new Date(y, m - 1, d);
  if (isNaN(dt.getTime())) return s;
  return `${pad(dt.getDate())} ${MONTHS[dt.getMonth()].slice(0, 3)} ${dt.getFullYear()}`;
};

function getRange(mode, ref) {
  const d = fromStr(ref || today());
  if (mode === "day") return { from: ref, to: ref, label: `${DAYS[d.getDay()]}, ${prettyDate(ref)}` };
  if (mode === "week") {
    const from = weekStart(ref || today());
    const to = addDays(from, 6);
    return { from, to, label: `Sat, ${prettyDate(from)} – Fri, ${prettyDate(to)}` };
  }
  if (mode === "month") {
    const from = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`;
    const to = toStr(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    return { from, to, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}` };
  }
  if (mode === "year") {
    return { from: `${d.getFullYear()}-01-01`, to: `${d.getFullYear()}-12-31`, label: String(d.getFullYear()) };
  }
  return { from: "0000-01-01", to: "9999-12-31", label: "All Time" };
}

function shiftRef(mode, ref, dir) {
  const d = fromStr(ref || today());
  if (mode === "day") return addDays(ref, dir);
  if (mode === "week") {
    const start = weekStart(ref || today());
    return addDays(start, 7 * dir);
  }
  if (mode === "month") return toStr(new Date(d.getFullYear(), d.getMonth() + dir, 1));
  if (mode === "year") return toStr(new Date(d.getFullYear() + dir, 0, 1));
  return ref;
}

const defaultForm = () => ({
  expense_date: today(),
  title: "",
  category: CATEGORIES[0],
  amount: "",
  payment_method: "Cash",
  paid_to: "",
  phone: "",
  from_bank: "",
  to_bank: "",
  note: "",
});

export default function ExpensesPage() {
  const router = useRouter();
  const [expenses, setExpenses] = useState([]);
  const [salesBills, setSalesBills] = useState([]);
  const [clients, setClients] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [form, setForm] = useState(defaultForm());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const [showDropdown, setShowDropdown] = useState(false);
  const [showFromBankDropdown, setShowFromBankDropdown] = useState(false);
  const [showToBankDropdown, setShowToBankDropdown] = useState(false);
  const [syncToLedger, setSyncToLedger] = useState(true);
  const [customClientType, setCustomClientType] = useState("supplier");
  const paidToRef = useRef(null);
  const fromBankRef = useRef(null);
  const toBankRef = useRef(null);

  // Expense Accounts & Ledgers (Top Sheet) States
  const [expenseAccounts, setExpenseAccounts] = useState([]);
  const [customCategories, setCustomCategories] = useState([]);
  const [addingCatOpen, setAddingCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatBusy, setNewCatBusy] = useState(false);

  // Monthly Recurring Bills States
  const [recurringBills, setRecurringBills] = useState([]);
  const [recurringModalOpen, setRecurringModalOpen] = useState(false);
  const [editingRecurring, setEditingRecurring] = useState(null);
  const [recurringBusy, setRecurringBusy] = useState(false);
  const [payingRecurring, setPayingRecurring] = useState(null);
  const [payRecurringForm, setPayRecurringForm] = useState({
    expense_date: today(),
    amount: "",
    payment_method: "Cash",
    note: "",
  });
  const [payRecurringBusy, setPayRecurringBusy] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [syncAccount, setSyncAccount] = useState(false);
  const [recordsTab, setRecordsTab] = useState("records"); // 'records' | 'accounts'
  const [accountSearch, setAccountSearch] = useState("");
  const [selectedAccountForLedger, setSelectedAccountForLedger] = useState(null);

  // Excel Import States
  const [showImportModal, setShowImportModal] = useState(false);
  const [importPreview, setImportPreview] = useState(null);
  const [importBusy, setImportBusy] = useState(false);

  // Excel / PDF Language Modal States
  const [excelLangModal, setExcelLangModal] = useState({
    isOpen: false,
    type: "expenses", // 'expenses' | 'salary' | 'comparison'
    title: "Download Expense Report",
    format: "xlsx", // 'xlsx' | 'pdf'
  });
  const [translatingExcel, setTranslatingExcel] = useState(false);
  const [translatingProgress, setTranslatingProgress] = useState(0);
  const [importErr, setImportErr] = useState("");
  const [importSyncToLedger, setImportSyncToLedger] = useState(true);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  // Expense Popup Detail & Edit States
  const [selectedExpenseForModal, setSelectedExpenseForModal] = useState(null);
  const [isEditingModal, setIsEditingModal] = useState(false);
  const [editModalData, setEditModalData] = useState(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [modalErr, setModalErr] = useState("");
  const [showModalDropdown, setShowModalDropdown] = useState(false);
  const [showModalFromBankDropdown, setShowModalFromBankDropdown] = useState(false);
  const [showModalToBankDropdown, setShowModalToBankDropdown] = useState(false);
  const modalPaidToRef = useRef(null);
  const modalFromBankRef = useRef(null);
  const modalToBankRef = useRef(null);

  // Synchronized Duration Filter States (shared between Top KPI Overview & Bottom Expense Table): 'day' | 'week' | 'month' | 'year' | 'all'
  const [mode, setMode] = useState("day");
  const [ref, setRef] = useState(today());
  const range = useMemo(() => getRange(mode, ref), [mode, ref]);
  const [catFilter, setCatFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [mobileVisibleCount, setMobileVisibleCount] = useState(24);
  const [analysisTab, setAnalysisTab] = useState("pie"); // 'pie' | 'compare'
  const [hoveredCat, setHoveredCat] = useState(null);
  const expenseDesktopWrapRef = useRef(null);
  const expenseDesktopSentinelRef = useRef(null);
  const expenseMobileSentinelRef = useRef(null);

  useEffect(() => {
    setMobileVisibleCount(24);
  }, [mode, ref, catFilter, search]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observers = [];

    if (expenseDesktopSentinelRef.current && expenseDesktopWrapRef.current) {
      const obsDesktop = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            setMobileVisibleCount((c) => c + 24);
          }
        },
        { root: expenseDesktopWrapRef.current, rootMargin: "140px" }
      );
      obsDesktop.observe(expenseDesktopSentinelRef.current);
      observers.push(obsDesktop);
    }

    if (expenseMobileSentinelRef.current) {
      const obsMobile = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            setMobileVisibleCount((c) => c + 24);
          }
        },
        { rootMargin: "200px" }
      );
      obsMobile.observe(expenseMobileSentinelRef.current);
      observers.push(obsMobile);
    }

    return () => observers.forEach((o) => o.disconnect());
  });

  const kpiMode = mode;
  const kpiRef = ref;
  const kpiRange = range;
  const setKpiMode = setMode;
  const setKpiRef = setRef;

  async function load() {
    try {
      const res = await fetch("/api/expenses");
      if (res.status === 401) return router.replace("/");
      const data = await res.json();
      if (res.ok) {
        const x = data.expenses || [];
        setExpenses(x);
        setClientCache("expenses_list", x);
        setInitialLoading(false);
      }
    } catch (e) {
      console.error(e);
      setInitialLoading(false);
    }
    loadSalesBills();
    loadAccounts();
    loadCustomCategories();
    loadRecurringBills();
  }

  async function loadRecurringBills() {
    try {
      const res = await fetch("/api/recurring-bills", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setRecurringBills(Array.isArray(data.bills) ? data.bills : []);
      }
    } catch (e) {
      console.error("Failed to load recurring bills", e);
    }
  }

  const recurringWithStatus = useMemo(() => {
    const t = today();
    const curMonth = t.slice(0, 7);
    const curDay = Number(t.slice(8, 10)) || 1;
    return (recurringBills || []).map((b) => {
      const isPaid = b.last_paid_month === curMonth;
      const dueDay = Number(b.due_day) || 10;
      const remindDays = Number(b.remind_days ?? 5);
      const daysLeft = dueDay - curDay;
      const isOverdue = !isPaid && daysLeft < 0;
      const isWarning = !isPaid && daysLeft >= 0 && daysLeft <= remindDays;
      return { ...b, isPaid, daysLeft, isOverdue, isWarning, curMonth };
    });
  }, [recurringBills]);

  const dueWarningBills = useMemo(
    () => recurringWithStatus.filter((b) => b.isOverdue || b.isWarning),
    [recurringWithStatus]
  );

  function openCreateRecurringModal() {
    setEditingRecurring({
      id: null,
      title: "",
      category: "General",
      estimated_amount: "",
      payment_method: "Cash",
      paid_to: "",
      due_day: 10,
      remind_days: 5,
      note: "",
    });
    setRecurringModalOpen(true);
  }

  function openEditRecurringModal(b) {
    setEditingRecurring({
      id: b.id,
      title: b.title || "",
      category: b.category || "General",
      estimated_amount: b.estimated_amount || "",
      payment_method: b.payment_method || "Cash",
      paid_to: b.paid_to || "",
      due_day: b.due_day || 10,
      remind_days: b.remind_days ?? 5,
      note: b.note || "",
    });
    setRecurringModalOpen(true);
  }

  async function handleSaveRecurring(e) {
    e.preventDefault();
    if (!editingRecurring?.title?.trim()) return;
    setRecurringBusy(true);
    try {
      const res = await fetch("/api/recurring-bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: editingRecurring.id ? "update" : "create",
          ...editingRecurring,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setRecurringModalOpen(false);
        await loadRecurringBills();
      } else {
        alert(data.error || "Failed to save monthly bill");
      }
    } catch (err) {
      alert("Network error while saving monthly bill");
    } finally {
      setRecurringBusy(false);
    }
  }

  async function handleDeleteRecurring(b) {
    if (!confirm(`Remove "${b.title}" from Monthly Bills?`)) return;
    try {
      const res = await fetch(`/api/recurring-bills?id=${b.id}`, { method: "DELETE" });
      if (res.ok) {
        await loadRecurringBills();
      }
    } catch (err) {
      alert("Failed to remove monthly bill");
    }
  }

  function openPayRecurringModal(b) {
    setPayingRecurring(b);
    setPayRecurringForm({
      expense_date: today(),
      amount: b.estimated_amount > 0 ? String(b.estimated_amount) : "",
      payment_method: b.payment_method || "Cash",
      note: b.note || `Monthly Bill (${today().slice(0, 7)})`,
    });
  }

  async function handleConfirmPayRecurring(e) {
    e.preventDefault();
    if (!payingRecurring) return;
    const amt = Number(payRecurringForm.amount);
    if (!amt || amt <= 0) {
      alert("Enter a valid payment amount");
      return;
    }
    setPayRecurringBusy(true);
    try {
      const res = await fetch("/api/recurring-bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pay",
          id: payingRecurring.id,
          expense_date: payRecurringForm.expense_date,
          amount: amt,
          payment_method: payRecurringForm.payment_method,
          note: payRecurringForm.note,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setPayingRecurring(null);
        await Promise.all([loadRecurringBills(), loadExpenses()]);
      } else {
        alert(data.error || "Failed to pay monthly bill");
      }
    } catch (err) {
      alert("Network error while paying monthly bill");
    } finally {
      setPayRecurringBusy(false);
    }
  }

  async function loadCustomCategories() {
    try {
      const res = await fetch("/api/expense-categories");
      if (res.ok) {
        const data = await res.json();
        setCustomCategories(Array.isArray(data.categories) ? data.categories : []);
      }
    } catch (e) {
      console.error("Failed to load custom categories", e);
    }
  }

  async function handleSaveNewCategory(applyTo = "create") {
    const clean = newCatName.trim();
    if (!clean) return;
    setNewCatBusy(true);
    try {
      const res = await fetch("/api/expense-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setCustomCategories(data.categories || []);
        if (applyTo === "edit" && editModalData) {
          handleEditModalCategoryChange(clean);
        } else {
          handleCategoryChange(clean);
        }
        setNewCatName("");
        setAddingCatOpen(false);
      } else {
        alert(data.error || "Failed to save category");
      }
    } catch (err) {
      alert("Network error while saving category");
    } finally {
      setNewCatBusy(false);
    }
  }

  const allCategories = useMemo(() => {
    const seen = new Set(CATEGORIES.map((c) => c.toLowerCase()));
    const merged = [...CATEGORIES];
    for (const c of customCategories) {
      if (c && !seen.has(c.toLowerCase())) {
        seen.add(c.toLowerCase());
        merged.push(c);
      }
    }
    for (const x of expenses) {
      const c = (x.category || "").trim();
      if (c && !seen.has(c.toLowerCase())) {
        seen.add(c.toLowerCase());
        merged.push(c);
      }
    }
    return merged;
  }, [customCategories, expenses]);

  async function loadAccounts() {
    try {
      const res = await fetch("/api/expense-accounts");
      if (res.ok) {
        const data = await res.json();
        const accs = data.accounts || [];
        setExpenseAccounts(accs);
        setClientCache("expense_accounts_list", accs);
      }
    } catch (e) {
      console.error("Failed to load expense accounts", e);
    }
  }

  async function loadSalesBills() {
    try {
      const res = await fetch("/api/bill-entry");
      if (res.ok) {
        const data = await res.json();
        const b = data.bills || [];
        setSalesBills(b);
        setClientCache("sales_bills", b);
      }
    } catch (e) {
      console.error("Failed to load sales bills for cash in hand sync", e);
    }
  }

  async function loadClients() {
    try {
      const res = await fetch("/api/clients");
      if (res.ok) {
        const list = await res.json();
        const c = list || [];
        setClients(c);
        setClientCache("expenses_clients", c);
      }
    } catch (e) {
      console.error("Failed to load clients list", e);
    }
  }

  const [extraStaff, setExtraStaff] = useState([]);

  // Load custom staff saved in browser
  useEffect(() => {
    try {
      const saved = localStorage.getItem("cew_extra_staff");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setExtraStaff(parsed);
      }
    } catch (_) { }
  }, []);

  function addCustomStaff(name) {
    const trimmed = (name || "").trim();
    if (!trimmed) return;
    if (
      !DEFAULT_STAFF.some((s) => s.toLowerCase() === trimmed.toLowerCase()) &&
      !extraStaff.some((s) => s.toLowerCase() === trimmed.toLowerCase())
    ) {
      setExtraStaff((prev) => {
        const next = [...prev, trimmed];
        try {
          localStorage.setItem("cew_extra_staff", JSON.stringify(next));
        } catch (_) { }
        return next;
      });
    }
  }

  const allStaff = useMemo(() => {
    const list = [...DEFAULT_STAFF];
    extraStaff.forEach((s) => {
      if (!list.some((existing) => existing.toLowerCase() === s.toLowerCase())) {
        list.push(s);
      }
    });
    return list;
  }, [extraStaff]);

  const isSalary = form.category === "Salary";
  const isOvertime = form.category === "Overtime";
  const isStaffExpense = isSalary; // Only Salary is staff expense. Overtime is a general business expense.
  const isSupplierPayment = form.category === "Supplier Payment (Raw Materials)";
  const isBankDeposit = isDepositCategory(form.category);

  const filteredStaff = useMemo(() => {
    const q = (form.paid_to || "").trim().toLowerCase();
    if (!q) return allStaff;
    return allStaff.filter((s) => s.toLowerCase().includes(q));
  }, [allStaff, form.paid_to]);

  const filteredBanks = useMemo(() => {
    const q = (form.paid_to || "").trim().toLowerCase();
    if (!q) return POPULAR_BANKS;
    return POPULAR_BANKS.filter((b) => b.toLowerCase().includes(q));
  }, [form.paid_to]);

  const filteredFromBanks = useMemo(() => {
    const q = (form.from_bank || "").trim().toLowerCase();
    if (!q) return POPULAR_BANKS;
    return POPULAR_BANKS.filter((b) => b.toLowerCase().includes(q));
  }, [form.from_bank]);

  const filteredToBanks = useMemo(() => {
    const q = (form.to_bank || "").trim().toLowerCase();
    if (!q) return POPULAR_BANKS;
    return POPULAR_BANKS.filter((b) => b.toLowerCase().includes(q));
  }, [form.to_bank]);

  const matchedStaff = useMemo(() => {
    const q = (form.paid_to || "").trim().toLowerCase();
    if (!q) return null;
    return allStaff.find((s) => s.toLowerCase() === q) || null;
  }, [allStaff, form.paid_to]);

  const filteredExpenseAccounts = useMemo(() => {
    const q = (form.paid_to || "").trim().toLowerCase();
    if (!q) return expenseAccounts;
    return expenseAccounts.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        (a.account_id && a.account_id.toLowerCase().includes(q)) ||
        (a.phone && a.phone.includes(q))
    );
  }, [expenseAccounts, form.paid_to]);

  const filteredAccountsList = useMemo(() => {
    const q = (accountSearch || "").trim().toLowerCase();
    if (!q) return expenseAccounts;
    return expenseAccounts.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        (a.account_id && a.account_id.toLowerCase().includes(q)) ||
        (a.phone && a.phone.includes(q)) ||
        (a.category && a.category.toLowerCase().includes(q))
    );
  }, [expenseAccounts, accountSearch]);

  const accountLedgerExpenses = useMemo(() => {
    if (!selectedAccountForLedger) return [];
    const accId = selectedAccountForLedger.account_id;
    const accName = (selectedAccountForLedger.name || "").trim().toLowerCase();
    return expenses.filter(
      (x) =>
        (x.account_id && x.account_id === accId) ||
        (!x.account_id && (x.paid_to || "").trim().toLowerCase() === accName)
    );
  }, [expenses, selectedAccountForLedger]);

  function handleSelectExpenseAccount(acc) {
    setForm((prev) => ({
      ...prev,
      paid_to: acc.name,
      phone: acc.phone || prev.phone,
    }));
    setSelectedAccountId(acc.account_id);
    setSyncAccount(true);
    setShowDropdown(false);
  }

  function handleCategoryChange(cat) {
    const isStaff = cat === "Salary";
    const isSupplier = cat === "Supplier Payment (Raw Materials)";
    const isDeposit = isDepositCategory(cat);

    setForm((prev) => {
      let nextPaidTo = prev.paid_to;
      let nextTitle = prev.title;
      let nextMethod = prev.payment_method;
      let nextToBank = prev.to_bank;

      if (isDeposit) {
        nextTitle = nextPaidTo?.trim() ? `Bank Deposit - ${nextPaidTo.trim()}` : "Bank Deposit";
      } else if (isStaff) {
        nextTitle = nextPaidTo?.trim() ? `Salary - ${nextPaidTo.trim()}` : "Staff Salary";
      } else if (isSupplier) {
        nextTitle = nextPaidTo?.trim() ? `Supplier Payment - ${nextPaidTo.trim()}` : "Supplier Payment";
      } else {
        // If switching from auto-title categories to general categories and title was auto-generated
        if (
          prev.category === "Bank Deposit" ||
          isDepositCategory(prev.category) ||
          prev.category === "Salary" ||
          prev.category === "Supplier Payment (Raw Materials)"
        ) {
          if (
            !nextTitle ||
            nextTitle === "Bank Deposit" ||
            nextTitle.startsWith("Bank Deposit -") ||
            nextTitle === "Staff Salary" ||
            nextTitle.startsWith("Salary -") ||
            nextTitle === "Supplier Payment" ||
            nextTitle.startsWith("Supplier Payment -")
          ) {
            nextTitle = "";
          }
        }
      }

      return {
        ...prev,
        category: cat,
        paid_to: nextPaidTo,
        title: nextTitle,
        payment_method: nextMethod,
        to_bank: nextToBank,
      };
    });

    if (isStaff || isSupplier || isDeposit) {
      setSyncToLedger(isSupplier);
      setShowDropdown(true);
    } else {
      setSyncToLedger(false);
      setShowDropdown(false);
    }
  }

  function handleSelectBank(bankName) {
    setForm((prev) => ({
      ...prev,
      paid_to: bankName,
      to_bank: bankName,
      title: !prev.title || prev.title === "Bank Deposit" || prev.title.startsWith("Bank Deposit -")
        ? `Bank Deposit - ${bankName}`
        : prev.title,
    }));
    setShowDropdown(false);
  }

  function handleSelectStaff(st) {
    setForm((prev) => ({
      ...prev,
      paid_to: st,
      title:
        !prev.title ||
          prev.title === "Staff Salary" ||
          prev.title.startsWith("Salary -")
          ? `Salary - ${st}`
          : prev.title,
    }));
    setShowDropdown(false);
  }

  function handleAddCustomStaff(name) {
    addCustomStaff(name);
    handleSelectStaff(name);
  }

  useEffect(() => {
    const cachedExpenses = getClientCache("expenses_list");
    const cachedSalesBills = getClientCache("sales_bills");
    const cachedClients = getClientCache("expenses_clients");
    const cachedAccounts = getClientCache("expense_accounts_list");
    if (cachedExpenses) {
      setExpenses(cachedExpenses);
      setInitialLoading(false);
    }
    if (cachedSalesBills) {
      setSalesBills(cachedSalesBills);
    }
    if (cachedClients) {
      setClients(cachedClients);
    }
    if (cachedAccounts) {
      setExpenseAccounts(cachedAccounts);
    }
    load();
    loadClients();
    loadSalesBills();
    loadAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (paidToRef.current && !paidToRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
      if (fromBankRef.current && !fromBankRef.current.contains(event.target)) {
        setShowFromBankDropdown(false);
      }
      if (toBankRef.current && !toBankRef.current.contains(event.target)) {
        setShowToBankDropdown(false);
      }
      if (modalPaidToRef.current && !modalPaidToRef.current.contains(event.target)) {
        setShowModalDropdown(false);
      }
      if (modalFromBankRef.current && !modalFromBankRef.current.contains(event.target)) {
        setShowModalFromBankDropdown(false);
      }
      if (modalToBankRef.current && !modalToBankRef.current.contains(event.target)) {
        setShowModalToBankDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isEditSalary = editModalData?.category === "Salary";
  const isEditOvertime = editModalData?.category === "Overtime";
  const isEditStaffExpense = isEditSalary; // Only Salary is staff expense. Overtime is a general business expense.
  const isEditSupplierPayment = editModalData?.category === "Supplier Payment (Raw Materials)";

  const filteredEditStaff = useMemo(() => {
    if (!editModalData) return allStaff;
    const q = (editModalData.paid_to || "").trim().toLowerCase();
    if (!q) return allStaff;
    return allStaff.filter((s) => s.toLowerCase().includes(q));
  }, [allStaff, editModalData?.paid_to]);

  const filteredEditBanks = useMemo(() => {
    if (!editModalData) return POPULAR_BANKS;
    const q = (editModalData.paid_to || "").trim().toLowerCase();
    if (!q) return POPULAR_BANKS;
    return POPULAR_BANKS.filter((b) => b.toLowerCase().includes(q));
  }, [editModalData?.paid_to]);

  const filteredModalFromBanks = useMemo(() => {
    if (!editModalData) return POPULAR_BANKS;
    const q = (editModalData.from_bank || "").trim().toLowerCase();
    if (!q) return POPULAR_BANKS;
    return POPULAR_BANKS.filter((b) => b.toLowerCase().includes(q));
  }, [editModalData?.from_bank]);

  const filteredModalToBanks = useMemo(() => {
    if (!editModalData) return POPULAR_BANKS;
    const q = (editModalData.to_bank || "").trim().toLowerCase();
    if (!q) return POPULAR_BANKS;
    return POPULAR_BANKS.filter((b) => b.toLowerCase().includes(q));
  }, [editModalData?.to_bank]);

  const filteredClients = useMemo(() => {
    const q = (form.paid_to || "").trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => (c.name || "").toLowerCase().includes(q));
  }, [clients, form.paid_to]);

  const filteredEditClients = useMemo(() => {
    if (!editModalData) return clients;
    const q = (editModalData.paid_to || "").trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => (c.name || "").toLowerCase().includes(q));
  }, [clients, editModalData?.paid_to]);

  const filteredEditAccounts = useMemo(() => {
    if (!editModalData) return expenseAccounts;
    const q = (editModalData.paid_to || "").trim().toLowerCase();
    if (!q) return expenseAccounts;
    return expenseAccounts.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        (a.account_id && a.account_id.toLowerCase().includes(q)) ||
        (a.phone && a.phone.includes(q))
    );
  }, [expenseAccounts, editModalData?.paid_to]);

  function handleSelectEditModalAccount(acc) {
    setEditModalData((prev) => ({
      ...prev,
      paid_to: acc.name,
      phone: acc.phone || prev.phone,
      account_id: acc.account_id,
      sync_account: true,
    }));
    setShowModalDropdown(false);
  }

  function handleCreateNewAccountInEditModal(name) {
    setEditModalData((prev) => ({
      ...prev,
      paid_to: name,
      account_id: null,
      sync_account: true,
    }));
    setShowModalDropdown(false);
  }

  const matchedClient = useMemo(() => {
    const q = (form.paid_to || "").trim().toLowerCase();
    if (!q) return null;
    return clients.find((c) => (c.name || "").toLowerCase() === q) || null;
  }, [clients, form.paid_to]);

  function handleSelectClient(c) {
    setForm((prev) => ({
      ...prev,
      paid_to: c.name,
      title:
        !prev.title ||
          prev.title === "Supplier Payment" ||
          prev.title.startsWith("Supplier Payment -")
          ? `Supplier Payment - ${c.name}`
          : prev.title,
    }));
    setSyncToLedger(true);
    setShowDropdown(false);
  }

  async function handleLogout() {
    try {
      sessionStorage.removeItem("cew_session_active");
      sessionStorage.removeItem("cew_last_active");
    } catch {}
    try {
      await fetch("/api/auth/logout", { method: "DELETE" });
    } catch {}
    router.replace("/");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErr("");
    setOk("");
    setBusy(true);

    if (isStaffExpense && form.paid_to.trim()) {
      addCustomStaff(form.paid_to.trim());
    }

    const isLinked = Boolean(
      !isStaffExpense &&
      !isDepositCategory(form.category) &&
      (isSupplierPayment || matchedClient) &&
      syncToLedger &&
      form.paid_to.trim()
    );
    const clientType = matchedClient
      ? (matchedClient.type === "dealer" ? "dealer" : "supplier")
      : customClientType;

    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          to_bank: isDepositCategory(form.category) ? (form.to_bank || form.paid_to.trim()) : form.to_bank,
          from_bank: isDepositCategory(form.category) ? (form.from_bank || "Cash Drawer") : form.from_bank,
          sync_to_ledger: isLinked,
          sync_account: Boolean(syncAccount),
          account_id: selectedAccountId || undefined,
          client_type: clientType,
        }),
      });
      if (res.status === 401) return router.replace("/");
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to save expense");
      } else {
        const syncMsg = isLinked
          ? ` • Synced as payment in ${form.paid_to.trim()}'s purchase ledger`
          : (syncAccount && form.paid_to.trim()
            ? ` • Synced to ${form.paid_to.trim()}'s Expense Ledger (${data.account_id || "Account"})`
            : "");
        setOk(`৳ ${fmt(form.amount)} expense recorded${syncMsg}.`);
        setRef(form.expense_date);
        setForm({
          ...defaultForm(),
          expense_date: form.expense_date,
          category: form.category,
          payment_method: form.payment_method,
        });
        setSelectedAccountId(null);
        setSyncAccount(false);
        await load();
        await loadClients();
        await loadAccounts();
      }
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  function startEditingModal(targetExpense = null, autoOpenDropdown = false) {
    const x = targetExpense || selectedExpenseForModal;
    if (!x) return;
    setSelectedExpenseForModal(x);
    const matchedAcc = expenseAccounts.find(
      (a) =>
        (x.account_id && a.account_id === x.account_id) ||
        (x.paid_to && a.name.toLowerCase() === (x.paid_to || "").trim().toLowerCase())
    );
    const initialAccountId = x.account_id || matchedAcc?.account_id || null;
    const initialSync = Boolean(x.account_id || matchedAcc || autoOpenDropdown);

    setEditModalData({
      id: x.id,
      expense_date: x.expense_date || today(),
      title: x.title || "",
      category: x.category || "General",
      amount: x.amount != null ? String(x.amount) : "",
      payment_method: x.payment_method || "Cash",
      paid_to: x.paid_to || "",
      phone: x.phone || "",
      from_bank: x.from_bank || "",
      to_bank: x.to_bank || "",
      note: x.note || "",
      sync_account: initialSync,
      account_id: initialAccountId,
    });
    setIsEditingModal(true);
    setShowModalDropdown(Boolean(autoOpenDropdown));
    setModalErr("");
  }

  function handleEditModalCategoryChange(cat) {
    const isStaff = cat === "Salary";
    const isSupplier = cat === "Supplier Payment (Raw Materials)";
    const isDeposit = isDepositCategory(cat);

    setEditModalData((prev) => {
      if (!prev) return prev;
      let nextPaidTo = prev.paid_to;
      let nextTitle = prev.title;
      let nextMethod = prev.payment_method;
      let nextToBank = prev.to_bank;

      if (isDeposit) {
        nextTitle = nextPaidTo?.trim() ? `Bank Deposit - ${nextPaidTo.trim()}` : "Bank Deposit";
      } else if (isStaff) {
        nextTitle = nextPaidTo?.trim() ? `Salary - ${nextPaidTo.trim()}` : "Staff Salary";
      } else if (isSupplier) {
        nextTitle = nextPaidTo?.trim() ? `Supplier Payment - ${nextPaidTo.trim()}` : "Supplier Payment";
      } else {
        if (
          prev.category === "Bank Deposit" ||
          isDepositCategory(prev.category) ||
          prev.category === "Salary" ||
          prev.category === "Supplier Payment (Raw Materials)"
        ) {
          if (
            !nextTitle ||
            nextTitle === "Bank Deposit" ||
            nextTitle.startsWith("Bank Deposit -") ||
            nextTitle === "Staff Salary" ||
            nextTitle.startsWith("Salary -") ||
            nextTitle === "Supplier Payment" ||
            nextTitle.startsWith("Supplier Payment -")
          ) {
            nextTitle = "";
          }
        }
      }

      return {
        ...prev,
        category: cat,
        paid_to: nextPaidTo,
        title: nextTitle,
        payment_method: nextMethod,
        to_bank: nextToBank,
      };
    });

    if (isStaff || isSupplier || isDeposit) {
      setShowModalDropdown(true);
    } else {
      setShowModalDropdown(false);
    }
  }

  function handleSelectEditModalBank(bankName) {
    setEditModalData((prev) => ({
      ...prev,
      paid_to: bankName,
      to_bank: bankName,
      title: !prev.title || prev.title === "Bank Deposit" || prev.title.startsWith("Bank Deposit -")
        ? `Bank Deposit - ${bankName}`
        : prev.title,
    }));
    setShowModalDropdown(false);
  }

  function handleSelectEditModalStaff(st) {
    setEditModalData((prev) => ({
      ...prev,
      paid_to: st,
      title:
        !prev.title ||
          prev.title === "Staff Salary" ||
          prev.title.startsWith("Salary -")
          ? `Salary - ${st}`
          : prev.title,
    }));
    setShowModalDropdown(false);
  }

  function handleAddCustomStaffToModal(name) {
    addCustomStaff(name);
    handleSelectEditModalStaff(name);
  }

  function handleSelectEditModalClient(c) {
    setEditModalData((prev) => ({
      ...prev,
      paid_to: c.name,
      title:
        !prev.title ||
          prev.title === "Supplier Payment" ||
          prev.title.startsWith("Supplier Payment -")
          ? `Supplier Payment - ${c.name}`
          : prev.title,
    }));
    setShowModalDropdown(false);
  }

  async function handleSaveEditModal() {
    if (!editModalData) return;
    setModalBusy(true);
    setModalErr("");
    const amount = parseFloat(editModalData.amount);
    if (!editModalData.title.trim()) {
      setModalBusy(false);
      setModalErr("Expense title is required");
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      setModalBusy(false);
      setModalErr("Amount must be greater than 0");
      return;
    }

    if (isEditStaffExpense && editModalData.paid_to.trim()) {
      addCustomStaff(editModalData.paid_to.trim());
    }

    try {
      const res = await fetch("/api/expenses", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editModalData,
          to_bank: isDepositCategory(editModalData.category) ? (editModalData.to_bank || editModalData.paid_to.trim()) : editModalData.to_bank,
          from_bank: isDepositCategory(editModalData.category) ? (editModalData.from_bank || "Cash Drawer") : editModalData.from_bank,
          amount,
          sync_account: Boolean(editModalData.sync_account),
          account_id: editModalData.sync_account ? (editModalData.account_id || null) : null,
        }),
      });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setModalErr(data.error || "Failed to update expense");
        setModalBusy(false);
        return;
      }
      setOk("Expense updated successfully.");
      await load();
      await loadAccounts();
      setIsEditingModal(false);
      setEditModalData(null);
      setSelectedExpenseForModal(null);
      setShowModalDropdown(false);
    } catch (err) {
      setModalErr(err.message || "Failed to save");
    } finally {
      setModalBusy(false);
    }
  }

  async function handleDeleteExpense(x) {
    if (!x) return;
    const syncNote = x.linked_entry_id ? "\n(This will also remove the linked payment from the ledger)" : "";
    if (!confirm(`Are you sure you want to delete expense "${x.title}" (৳ ${fmt(x.amount)})?${syncNote}`)) return;
    setModalBusy(true);
    try {
      const res = await fetch(`/api/expenses?id=${x.id}`, { method: "DELETE" });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      setOk("Expense deleted.");
      await load();
      await loadAccounts();
      if (selectedExpenseForModal?.id === x.id) {
        setSelectedExpenseForModal(null);
        setIsEditingModal(false);
        setEditModalData(null);
      }
    } catch (err) {
      alert("Failed to delete: " + err.message);
    } finally {
      setModalBusy(false);
    }
  }

  async function handleDeleteFromModal() {
    if (!selectedExpenseForModal) return;
    await handleDeleteExpense(selectedExpenseForModal);
  }

  async function handleDeleteAccount(acc) {
    if (!acc) return;
    const hasEntries = Number(acc.total_entries || 0) > 0;
    const warningMsg = hasEntries
      ? `Account "${acc.name}" (${acc.account_id}) has ${acc.total_entries} transaction entries totaling ৳ ${fmt(acc.total_paid || 0)}.\n\nDeleting this account will remove the account record. Any existing expense entries will remain in the general expense records without account linking.\n\nAre you sure you want to delete this account?`
      : `Are you sure you want to delete account "${acc.name}" (${acc.account_id})?`;

    if (!confirm(warningMsg)) return;

    try {
      const res = await fetch(`/api/expense-accounts?id=${encodeURIComponent(acc.account_id || acc.id)}`, {
        method: "DELETE",
      });
      if (res.status === 401) return router.replace("/");
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to delete account");
        return;
      }
      setOk(`Account "${acc.name}" deleted successfully.`);
      if (selectedAccountForLedger?.account_id === acc.account_id || selectedAccountForLedger?.id === acc.id) {
        setSelectedAccountForLedger(null);
      }
      await loadAccounts();
      await load();
    } catch (err) {
      alert("Failed to delete account: " + err.message);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((x) => {
      if (x.expense_date < range.from || x.expense_date > range.to) return false;
      if (catFilter !== "all" && x.category !== catFilter) return false;
      if (q) {
        const hay = `${x.title} ${x.paid_to || ""} ${x.phone || ""} ${x.note || ""} ${x.category} ${x.payment_method || ""} ${x.from_bank || ""} ${x.to_bank || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [expenses, range, catFilter, search]);

  // Separate Actual Business Expenses vs Bank Deposits (Fund Transfers)
  const { actualExpenses, depositTransfers, totalActualExpense, totalDeposits } = useMemo(() => {
    const actual = [];
    const deposits = [];
    let actualSum = 0;
    let depSum = 0;

    filtered.forEach((x) => {
      if (isDepositCategory(x.category)) {
        deposits.push(x);
        depSum += Number(x.amount || 0);
      } else {
        actual.push(x);
        actualSum += Number(x.amount || 0);
      }
    });

    return {
      actualExpenses: actual,
      depositTransfers: deposits,
      totalActualExpense: actualSum,
      totalDeposits: depSum,
    };
  }, [filtered]);

  // Primary Total Expense reflects ONLY actual expenses (Eliminating double counting!)
  const total = totalActualExpense;

  // Previous Period Data & Comparison Calculations
  const prevPeriodData = useMemo(() => {
    if (mode === "all") return null;
    const prevRefDate = shiftRef(mode, ref, -1);
    const pRange = getRange(mode, prevRefDate);

    const prevActual = expenses.filter(
      (x) =>
        x.expense_date >= pRange.from &&
        x.expense_date <= pRange.to &&
        !isDepositCategory(x.category)
    );
    const prevTotal = prevActual.reduce((s, x) => s + Number(x.amount || 0), 0);

    const catMap = new Map();
    prevActual.forEach((x) => {
      catMap.set(x.category, (catMap.get(x.category) || 0) + Number(x.amount || 0));
    });

    return {
      ref: prevRefDate,
      range: pRange,
      total: prevTotal,
      catMap,
      count: prevActual.length,
    };
  }, [expenses, mode, ref]);

  // Current Period Analysis Breakdown for Pie Chart
  const analysisBreakdown = useMemo(() => {
    const map = new Map();
    actualExpenses.forEach((x) => {
      map.set(x.category, (map.get(x.category) || 0) + Number(x.amount || 0));
    });

    const items = Array.from(map.entries())
      .map(([category, amount], idx) => ({
        category,
        amount,
        color: getCatColor(category, idx),
      }))
      .sort((a, b) => b.amount - a.amount);

    const periodTotal = items.reduce((s, x) => s + x.amount, 0);

    return {
      items: items.map((x) => ({
        ...x,
        percent: periodTotal > 0 ? (x.amount / periodTotal) * 100 : 0,
      })),
      total: periodTotal,
    };
  }, [actualExpenses]);

  // Comprehensive Category Comparison Data (Current vs Previous)
  const comparisonData = useMemo(() => {
    if (!prevPeriodData) return [];
    const allCategories = new Set([
      ...analysisBreakdown.items.map((x) => x.category),
      ...Array.from(prevPeriodData.catMap.keys()),
    ]);

    return Array.from(allCategories)
      .map((cat, idx) => {
        const curr = analysisBreakdown.items.find((x) => x.category === cat)?.amount || 0;
        const prev = prevPeriodData.catMap.get(cat) || 0;
        const diff = curr - prev;
        const pct = prev > 0 ? ((diff / prev) * 100) : (curr > 0 ? 100 : 0);
        return {
          category: cat,
          color: getCatColor(cat, idx),
          current: curr,
          previous: prev,
          diff,
          pct,
        };
      })
      .sort((a, b) => (b.current + b.previous) - (a.current + a.previous));
  }, [analysisBreakdown, prevPeriodData]);

  // Dynamic Category Sheet Tabs for quick filtering
  const categorySheetList = useMemo(() => {
    const map = new Map();
    const inRange = expenses.filter(
      (x) => x.expense_date >= range.from && x.expense_date <= range.to && !isDepositCategory(x.category)
    );
    inRange.forEach((x) => {
      const c = x.category;
      if (!map.has(c)) {
        map.set(c, { name: c, count: 0, total: 0 });
      }
      const item = map.get(c);
      item.count += 1;
      item.total += Number(x.amount || 0);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [expenses, range]);

  // Dedicated calculations for Top KPI Cards (filtered strictly by kpiRange)
  const { kpiActualExpense, kpiDeposits, kpiBankExpense, kpiCashExpense } = useMemo(() => {
    let actualSum = 0;
    let depSum = 0;
    let bankSum = 0;
    let cashSum = 0;

    expenses.forEach((x) => {
      const d = x.expense_date ? String(x.expense_date).slice(0, 10) : "";
      if (kpiMode !== "all" && (d < kpiRange.from || d > kpiRange.to)) return;

      const amt = Number(x.amount || 0);
      if (isDepositCategory(x.category)) {
        depSum += amt;
      } else {
        actualSum += amt;
        const isBank = x.payment_method === "Bank" || (Boolean(x.from_bank) && x.payment_method !== "Cash");
        if (isBank) {
          bankSum += amt;
        } else {
          cashSum += amt;
        }
      }
    });

    return {
      kpiActualExpense: actualSum,
      kpiDeposits: depSum,
      kpiBankExpense: bankSum,
      kpiCashExpense: cashSum,
    };
  }, [expenses, kpiMode, kpiRange]);

  const kpiCashSummary = useMemo(() => {
    let allTimeSalesCash = 0;
    let prevSalesCash = 0;
    let periodSalesCash = 0;
    let allTimeTotalSales = 0;
    let periodTotalSales = 0;
    let allTimeSalesDue = 0;
    let periodSalesDue = 0;

    (salesBills || []).forEach((b) => {
      const tb = Number(b.total_bill || 0);
      const p = Number(b.client_payment || 0);
      const da = Number(b.due_advance || 0);
      const due = da > 0 ? da : 0;
      const d = b.bill_date ? String(b.bill_date).slice(0, 10) : "";

      allTimeTotalSales += tb;
      allTimeSalesCash += p;
      allTimeSalesDue += due;

      if (kpiMode !== "all" && d && d < kpiRange.from) {
        prevSalesCash += p;
      }

      if (kpiMode === "all" || (d && d >= kpiRange.from && d <= kpiRange.to)) {
        periodTotalSales += tb;
        periodSalesCash += p;
        periodSalesDue += due;
      }
    });

    let allTimeCashExpense = 0;
    let prevCashExpense = 0;
    let periodCashExpense = 0;
    let allTimeBankDeposits = 0;
    let prevBankDeposits = 0;
    let periodBankDeposits = 0;

    expenses.forEach((x) => {
      const amt = Number(x.amount || 0);
      const isDep = isDepositCategory(x.category);
      const isCash = !x.payment_method || x.payment_method === "Cash";
      const d = x.expense_date ? String(x.expense_date).slice(0, 10) : "";
      const isPrior = kpiMode !== "all" && d && d < kpiRange.from;
      const inKpi = kpiMode === "all" || (d && d >= kpiRange.from && d <= kpiRange.to);

      if (isDep) {
        allTimeBankDeposits += amt;
        if (isPrior) prevBankDeposits += amt;
        if (inKpi) periodBankDeposits += amt;
      } else if (isCash) {
        allTimeCashExpense += amt;
        if (isPrior) prevCashExpense += amt;
        if (inKpi) periodCashExpense += amt;
      }
    });

    const allTimeCashOutflow = allTimeCashExpense + allTimeBankDeposits;
    const allTimeNetCashInHand = allTimeSalesCash - allTimeCashOutflow;

    const prevCashOutflow = prevCashExpense + prevBankDeposits;
    const prevCashInHand = prevSalesCash - prevCashOutflow;

    const periodCashOutflow = periodCashExpense + periodBankDeposits;
    const periodNetCash = periodSalesCash - periodCashOutflow;

    const totalClosingCashInHand = kpiMode === "all" ? allTimeNetCashInHand : (prevCashInHand + periodNetCash);

    return {
      allTimeSalesCash,
      prevSalesCash,
      periodSalesCash,
      allTimeTotalSales,
      periodTotalSales,
      allTimeSalesDue,
      periodSalesDue,

      allTimeCashOutflow,
      allTimeNetCashInHand,

      prevCashOutflow,
      prevCashInHand,

      periodCashOutflow,
      periodNetCash,

      totalClosingCashInHand,
    };
  }, [salesBills, expenses, kpiMode, kpiRange]);

  // Bank Account Tracking & Balances across all-time and current period
  const bankAccountSummary = useMemo(() => {
    let allTimeDeposits = 0;
    let allTimeBankSpent = 0;
    let periodBankSpent = 0;
    const perBankMap = new Map();

    const getBank = (name) => {
      const clean = (name || "").trim() || "Main Bank";
      if (!perBankMap.has(clean)) {
        perBankMap.set(clean, { name: clean, deposits: 0, spent: 0, balance: 0 });
      }
      return perBankMap.get(clean);
    };

    expenses.forEach((x) => {
      const isDep = isDepositCategory(x.category);
      const amt = Number(x.amount || 0);

      if (isDep) {
        allTimeDeposits += amt;
        const targetBank = x.to_bank || x.from_bank || x.paid_to || "Main Bank";
        const b = getBank(targetBank);
        b.deposits += amt;
        b.balance += amt;
      } else {
        const isBankPaid = x.payment_method === "Bank" || Boolean(x.from_bank);
        if (isBankPaid) {
          allTimeBankSpent += amt;
          const sourceBank = x.from_bank || x.to_bank || "Main Bank";
          const b = getBank(sourceBank);
          b.spent += amt;
          b.balance -= amt;

          if (x.expense_date >= range.from && x.expense_date <= range.to) {
            periodBankSpent += amt;
          }
        }
      }
    });

    const netBalance = allTimeDeposits - allTimeBankSpent;
    const banks = Array.from(perBankMap.values()).filter((b) => b.deposits > 0 || b.spent > 0);

    return {
      allTimeDeposits,
      allTimeBankSpent,
      periodBankSpent,
      netBalance,
      banks,
    };
  }, [expenses, range]);

  const byCategory = useMemo(() => {
    const m = new Map();
    filtered.forEach((x) => m.set(x.category, (m.get(x.category) || 0) + x.amount));
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
  }, [filtered]);

  const byDay = useMemo(() => {
    const m = new Map();
    filtered.forEach((x) => {
      if (!m.has(x.expense_date)) m.set(x.expense_date, []);
      m.get(x.expense_date).push(x);
    });
    return Array.from(m.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const visibleByDay = useMemo(() => {
    const m = new Map();
    filtered.slice(0, mobileVisibleCount).forEach((x) => {
      if (!m.has(x.expense_date)) m.set(x.expense_date, []);
      m.get(x.expense_date).push(x);
    });
    return Array.from(m.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered, mobileVisibleCount]);

  const activeDays = byDay.filter(([_, list]) => list.some((x) => !isDepositCategory(x.category))).length || byDay.length;

  const topCat = useMemo(() => {
    const m = new Map();
    actualExpenses.forEach((x) => m.set(x.category, (m.get(x.category) || 0) + x.amount));
    const sorted = Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
    return sorted[0] || byCategory[0];
  }, [actualExpenses, byCategory]);

  // Synchronized Total Cash in Hand & Sales Revenue (Sales Bills + Cash Expenses + Bank Deposits)
  const cashInHandSummary = useMemo(() => {
    // 1. Sales metrics (Billed Total, Cash Received, Dues from Customer Bills)
    let allTimeTotalSales = 0;
    let periodTotalSales = 0;
    let allTimeSalesCash = 0;
    let periodSalesCash = 0;
    let allTimeSalesDue = 0;
    let periodSalesDue = 0;
    let allTimeSalesCount = 0;
    let periodSalesCount = 0;

    (salesBills || []).forEach((b) => {
      const tb = Number(b.total_bill || 0);
      const p = Number(b.client_payment || 0);
      const da = Number(b.due_advance || 0);
      const due = da > 0 ? da : 0;
      const d = b.bill_date ? String(b.bill_date).slice(0, 10) : "";
      const inPeriod = d && d >= range.from && d <= range.to;

      allTimeTotalSales += tb;
      allTimeSalesCash += p;
      allTimeSalesDue += due;
      allTimeSalesCount += 1;

      if (inPeriod) {
        periodTotalSales += tb;
        periodSalesCash += p;
        periodSalesDue += due;
        periodSalesCount += 1;
      }
    });

    // 2. Cash spent on business expenses (Outflow)
    let allTimeCashExpense = 0;
    let periodCashExpense = 0;

    // 3. Cash deposited into Bank from drawer (Outflow to Bank)
    let allTimeBankDeposits = 0;
    let periodBankDeposits = 0;

    expenses.forEach((x) => {
      const amt = Number(x.amount || 0);
      const isDep = isDepositCategory(x.category);
      const isCash = !x.payment_method || x.payment_method === "Cash";
      const d = x.expense_date ? String(x.expense_date).slice(0, 10) : "";
      const inPeriod = d && d >= range.from && d <= range.to;

      if (isDep) {
        allTimeBankDeposits += amt;
        if (inPeriod) periodBankDeposits += amt;
      } else if (isCash) {
        allTimeCashExpense += amt;
        if (inPeriod) periodCashExpense += amt;
      }
    });

    const allTimeCashOutflow = allTimeCashExpense + allTimeBankDeposits;
    const allTimeNetCashInHand = allTimeSalesCash - allTimeCashOutflow;

    const periodCashOutflow = periodCashExpense + periodBankDeposits;
    const periodNetCash = periodSalesCash - periodCashOutflow;

    return {
      allTimeTotalSales,
      periodTotalSales,
      allTimeSalesCash,
      periodSalesCash,
      allTimeSalesDue,
      periodSalesDue,
      allTimeSalesCount,
      periodSalesCount,

      allTimeCashExpense,
      allTimeBankDeposits,
      allTimeCashOutflow,
      allTimeNetCashInHand,

      periodCashExpense,
      periodBankDeposits,
      periodCashOutflow,
      periodNetCash,
    };
  }, [salesBills, expenses, range]);

  function openExcelLanguageModal(type = "expenses", title = "Download Expense Report", format = "xlsx") {
    if (type === "expenses" && catFilter === "Salary") {
      type = "salary";
      title = "Download Salary Report";
    }
    setExcelLangModal({
      isOpen: true,
      type,
      title: title || (type === "salary" ? "Download Salary Report" : "Download Expense Report"),
      format: format || "xlsx",
    });
  }

  async function executeExportExcel(lang = "en", format = excelLangModal.format || "xlsx") {
    const isBn = lang === "bn";
    const isPdf = format === "pdf";
    if (isBn || isPdf) {
      setTranslatingExcel(true);
      setTranslatingProgress(5);
    }

    try {
      const actualExpenses = [...filtered]
        .filter((x) => !isDepositCategory(x.category))
        .sort((a, b) => a.expense_date.localeCompare(b.expense_date));

      const fundTransfers = [...filtered]
        .filter((x) => isDepositCategory(x.category))
        .sort((a, b) => a.expense_date.localeCompare(b.expense_date));

      const actualExpenseTotal = actualExpenses.reduce((s, x) => s + Number(x.amount || 0), 0);
      const fundTransferTotal = fundTransfers.reduce((s, x) => s + Number(x.amount || 0), 0);

      let cashExpenseTotal = 0;
      let bankExpenseTotal = 0;
      actualExpenses.forEach((x) => {
        const amt = Number(x.amount || 0);
        const isCash = !x.payment_method || String(x.payment_method).trim().toLowerCase() === "cash";
        if (isCash) {
          cashExpenseTotal += amt;
        } else {
          bankExpenseTotal += amt;
        }
      });

      const headerCompany = isBn ? "চৌধুরী ইঞ্জিনিয়ারিং ওয়ার্কস" : "CHOWDHURY ENGINEERING WORKS";
      const periodLabel = isBn ? translatePeriodLabel(range.label) : range.label;
      const reportTitle = isBn
        ? `খরচ ও ফান্ড ট্রান্সফার রিপোর্ট – ${periodLabel}`
        : `EXPENSE & FUND TRANSFER REPORT – ${range.label}`;
      const sec1Title = isBn ? "বিভাগ ১: প্রকৃত ব্যবসায়িক খরচসমূহ" : "SECTION 1: ACTUAL BUSINESS EXPENSES";
      const sec2Title = isBn ? "বিভাগ ২: ফান্ড ট্রান্সফার (ব্যাংক জমা)" : "SECTION 2: FUND TRANSFER (BANK DEPOSITS)";
      const colHeaders = isBn
        ? ["তারিখ", "বিবরণ / শিরোনাম", "ক্যাটাগরি", "পদ্ধতি", "প্রাপক / প্রদানকারী", "পরিমাণ (টাকা)"]
        : ["Date", "Title", "Category", "Method", "Paid To", "Amount (BDT)"];

      const actualRows = actualExpenses.length > 0
        ? actualExpenses.map((x) => [
            isBn ? toBengaliDigits(x.expense_date) : x.expense_date,
            x.title,
            isBn ? (BN_TERMS[x.category] || x.category) : x.category,
            isBn ? (BN_TERMS[x.payment_method] || x.payment_method || "নগদ") : (x.payment_method || "Cash"),
            x.paid_to || "-",
            isBn ? toBengaliCurrency(x.amount) : Number(x.amount || 0),
          ])
        : [[
            "-",
            isBn ? "এই সময়ের জন্য কোনো খরচ পাওয়া যায়নি" : "No actual expenses for this period",
            "-",
            "-",
            "-",
            isBn ? "০" : 0,
          ]];

      const transferRows = fundTransfers.length > 0
        ? fundTransfers.map((x) => [
            isBn ? toBengaliDigits(x.expense_date) : x.expense_date,
            x.title,
            isBn ? (BN_TERMS[x.category] || x.category) : x.category,
            isBn ? (BN_TERMS[x.payment_method] || x.payment_method || "নগদ") : (x.payment_method || "Cash"),
            x.paid_to || "-",
            isBn ? toBengaliCurrency(x.amount) : Number(x.amount || 0),
          ])
        : [[
            "-",
            isBn ? "এই সময়ের জন্য কোনো ফান্ড ট্রান্সফার নেই" : "No fund transfer records for this period",
            "-",
            "-",
            "-",
            isBn ? "০" : 0,
          ]];

      let rows = [
        [headerCompany],
        [reportTitle],
        [],
        [sec1Title],
        colHeaders,
        ...actualRows,
        [isBn ? "মোট প্রকৃত খরচ" : "TOTAL ACTUAL EXPENSE", "", "", "", "", isBn ? toBengaliCurrency(actualExpenseTotal) : actualExpenseTotal],
        [],
        [sec2Title],
        colHeaders,
        ...transferRows,
        [isBn ? "মোট ফান্ড ট্রান্সফার" : "TOTAL FUND TRANSFER", "", "", "", "", isBn ? toBengaliCurrency(fundTransferTotal) : fundTransferTotal],
        [],
        [isBn ? "সারসংক্ষেপ" : "SUMMARY"],
        [isBn ? "মোট প্রকৃত ব্যবসায়িক খরচ (টাকা)" : "Total Actual Business Expense (BDT)", "", "", "", "", isBn ? toBengaliCurrency(actualExpenseTotal) : actualExpenseTotal],
        [isBn ? "মোট ফান্ড ট্রান্সফার / ব্যাংক জমা (টাকা)" : "Total Fund Transfer / Bank Deposits (BDT)", "", "", "", "", isBn ? toBengaliCurrency(fundTransferTotal) : fundTransferTotal],
        [isBn ? "সর্বমোট আউটফ্লো / ব্যয় (টাকা)" : "Grand Total Outflow (BDT)", "", "", "", "", isBn ? toBengaliCurrency(actualExpenseTotal + fundTransferTotal) : actualExpenseTotal + fundTransferTotal],
        [],
        [],
        ["", "", "", "", isBn ? "ক্যাশ ড্রয়ার থেকে খরচ" : "Expense From Cash Drawer", isBn ? toBengaliCurrency(cashExpenseTotal) : cashExpenseTotal],
        ["", "", "", "", isBn ? "ব্যাংক অ্যাকাউন্ট থেকে খরচ" : "Expense From Bank Account", isBn ? toBengaliCurrency(bankExpenseTotal) : bankExpenseTotal],
        ["", "", "", "", isBn ? "প্রকৃত ব্যবসায়িক মোট খরচ (টাকা)" : "Actual Business Expense Total (BDT)", isBn ? toBengaliCurrency(actualExpenseTotal) : actualExpenseTotal],
      ];

      if (isBn) {
        rows = await batchTranslateTable(rows, (pct) => setTranslatingProgress(pct));
      }

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws["!cols"] = [
        { wch: 15 },
        { wch: 32 },
        { wch: 28 },
        { wch: 16 },
        { wch: 36 },
        { wch: 20 },
      ];

      applyExcelStyles(ws, isBn);

      XLSX.utils.book_append_sheet(wb, ws, isBn ? "সারসংক্ষেপ ও সব খরচ" : "Summary & All");

      const pdfSheets = isPdf ? [aoaToPdfSheet(rows, isBn ? "সারসংক্ষেপ ও সব খরচ" : "Summary & All", [5])] : [];

      // Group by Category to generate separate sheets for each category
      const categoryMap = new Map();
      filtered.forEach((x) => {
        if (!categoryMap.has(x.category)) {
          categoryMap.set(x.category, []);
        }
        categoryMap.get(x.category).push(x);
      });

      // Sort categories with actual expenses first by highest amount
      const sortedCats = Array.from(categoryMap.entries()).sort((a, b) => {
        const sumA = a[1].reduce((s, x) => s + Number(x.amount || 0), 0);
        const sumB = b[1].reduce((s, x) => s + Number(x.amount || 0), 0);
        return sumB - sumA;
      });

      for (const [catName, catItems] of sortedCats) {
        const sortedItems = [...catItems].sort((a, b) => a.expense_date.localeCompare(b.expense_date));
        const catTotal = sortedItems.reduce((s, x) => s + Number(x.amount || 0), 0);
        const catTitle = isBn ? (BN_TERMS[catName] || catName) : catName;

        let catRows = [
          [headerCompany],
          [isBn ? `${catTitle} – খরচ বিবরণ (${periodLabel})` : `${catName.toUpperCase()} – EXPENSE LEDGER (${range.label})`],
          [],
          colHeaders,
          ...sortedItems.map((x) => [
            isBn ? toBengaliDigits(x.expense_date) : x.expense_date,
            x.title,
            isBn ? (BN_TERMS[x.category] || x.category) : x.category,
            isBn ? (BN_TERMS[x.payment_method] || x.payment_method || "নগদ") : (x.payment_method || "Cash"),
            x.paid_to || "-",
            isBn ? toBengaliCurrency(x.amount) : Number(x.amount || 0),
          ]),
          [],
          [isBn ? `মোট ${catTitle}` : `TOTAL ${catName.toUpperCase()}`, "", "", "", "", isBn ? toBengaliCurrency(catTotal) : catTotal],
        ];

        if (isBn) {
          catRows = await batchTranslateTable(catRows, () => {});
        }

        const wsCat = XLSX.utils.aoa_to_sheet(catRows);
        wsCat["!cols"] = [
          { wch: 15 },
          { wch: 32 },
          { wch: 28 },
          { wch: 16 },
          { wch: 36 },
          { wch: 20 },
        ];
        applyExcelStyles(wsCat, isBn);

        let safeSheetName = (isBn ? (BN_TERMS[catName] || catName) : catName)
          .replace(/[\\\/\?\*\[\]\:]/g, " ")
          .trim()
          .slice(0, 31);

        let finalSheetName = safeSheetName;
        let counter = 2;
        while (wb.SheetNames.includes(finalSheetName)) {
          finalSheetName = `${safeSheetName.slice(0, 26)} (${counter++})`;
        }

        XLSX.utils.book_append_sheet(wb, wsCat, finalSheetName);
        if (isPdf) {
          pdfSheets.push(aoaToPdfSheet(catRows, finalSheetName, [5]));
        }
      }

      const langTag = isBn ? "_Bangla" : "";
      const safeRangeLabel = range.label.replace(/[^a-zA-Z0-9]+/g, "_");
      setTranslatingExcel(false);
      setTranslatingProgress(0);
      setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
      await new Promise((r) => setTimeout(r, 30));

      if (isPdf) {
        await exportReportToPdf({
          title: isBn ? "চৌধুরী ইঞ্জিনিয়ারিং ওয়ার্কস" : "CHOWDHURY ENGINEERING WORKS",
          subtitle: isBn ? `খরচ ও তহবিল স্থানান্তর রিপোর্ট (${translatePeriodLabel(range.label)})` : `Expense & Fund Transfer Report (${range.label})`,
          filename: `CEW_Expenses_${mode}_${safeRangeLabel}${langTag}.pdf`,
          sheets: pdfSheets,
          lang,
          orientation: "landscape",
        });
      } else {
        XLSX.writeFile(wb, `CEW_Expenses_${mode}_${safeRangeLabel}${langTag}.xlsx`);
      }
    } catch (err) {
      console.error("Export expense report error:", err);
      alert(`Failed to export ${isPdf ? "PDF" : "Excel"}. Please try again.`);
    } finally {
      setTranslatingExcel(false);
      setTranslatingProgress(0);
      setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
    }
  }

  // Download Exact Period Comparison Table vs Previous Period as Excel (.xlsx) or PDF (.pdf)
  async function executeExportComparisonExcel(lang = "en", format = excelLangModal.format || "xlsx") {
    if (!comparisonData || comparisonData.length === 0) {
      alert("No comparison data available for this period to export.");
      setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
      return;
    }

    const isBn = lang === "bn";
    const isPdf = format === "pdf";
    if (isBn || isPdf) {
      setTranslatingExcel(true);
      setTranslatingProgress(20);
    }

    try {
      const headerCompany = isBn ? "চৌধুরী ইঞ্জিনিয়ারিং ওয়ার্কস" : "CHOWDHURY ENGINEERING WORKS";
      const currLabel = isBn ? translatePeriodLabel(range.label) : range.label;
      const prevLabel = isBn
        ? translatePeriodLabel(prevPeriodData?.range?.label || "পূর্ববর্তী সময়কাল")
        : (prevPeriodData?.range?.label || "Previous Period");

      const reportTitle = isBn
        ? `খরচ তুলনা রিপোর্ট – ${currLabel} বনাম ${prevLabel}`
        : `EXPENSE PERIOD COMPARISON REPORT – ${range.label} vs ${prevPeriodData?.range?.label || "Previous"}`;

      const subtitle = isBn
        ? `বর্তমান সময়কাল: ${currLabel} | পূর্ববর্তী সময়কাল: ${prevLabel} | মোট ক্যাটাগরি: ${toBengaliDigits(comparisonData.length)}`
        : `Current Period: ${range.label} | Previous Period: ${prevPeriodData?.range?.label || "Previous"} | Total Categories: ${comparisonData.length}`;

      const colHeaders = isBn
        ? [
            "খরচের ক্যাটাগরি",
            `পূর্ববর্তী সময়কাল (${prevLabel})`,
            `বর্তমান সময়কাল (${currLabel})`,
            "পার্থক্য (টাকা)",
            "পরিবর্তন (%)",
            "ট্রেন্ড / অবস্থা",
          ]
        : [
            "Expense Category",
            `Previous (${prevPeriodData?.range?.label || "Prev"})`,
            `Current (${range.label})`,
            "Difference (BDT)",
            "Change (%)",
            "Trend / Status",
          ];

      const pTotal = prevPeriodData?.total || 0;
      const cTotal = total;
      const netDiff = cTotal - pTotal;
      const overallPct = pTotal > 0 ? ((netDiff / pTotal) * 100) : (cTotal > 0 ? 100 : 0);

      const rows = [
        [headerCompany],
        [reportTitle],
        [subtitle],
        [],
        colHeaders,
        ...comparisonData.map((row) => {
          const catName = isBn ? (BN_TERMS[row.category] || row.category) : row.category;
          const prevVal = isBn ? toBengaliCurrency(row.previous) : Number(row.previous || 0);
          const currVal = isBn ? toBengaliCurrency(row.current) : Number(row.current || 0);
          const diffVal = isBn ? toBengaliCurrency(row.diff) : Number(row.diff || 0);
          const pctVal = isBn
            ? `${row.diff > 0 ? "+" : ""}${toBengaliDigits(row.pct.toFixed(1))}%`
            : `${row.diff > 0 ? "+" : ""}${row.pct.toFixed(1)}%`;
          const trendVal = isBn
            ? (row.diff > 0 ? "বৃদ্ধি (▲)" : row.diff < 0 ? "হ্রাস (▼)" : "অপরিবর্তিত")
            : (row.diff > 0 ? "Increase (▲)" : row.diff < 0 ? "Decrease (▼)" : "No Change");

          return [catName, prevVal, currVal, diffVal, pctVal, trendVal];
        }),
        [],
        [
          isBn ? "সর্বমোট (TOTAL)" : "TOTAL",
          isBn ? toBengaliCurrency(pTotal) : Number(pTotal || 0),
          isBn ? toBengaliCurrency(cTotal) : Number(cTotal || 0),
          isBn ? toBengaliCurrency(netDiff) : Number(netDiff || 0),
          isBn
            ? `${netDiff > 0 ? "+" : ""}${toBengaliDigits(overallPct.toFixed(1))}%`
            : `${netDiff > 0 ? "+" : ""}${overallPct.toFixed(1)}%`,
          isBn
            ? (netDiff > 0 ? "বৃদ্ধি (▲)" : netDiff < 0 ? "হ্রাস (▼)" : "অপরিবর্তিত")
            : (netDiff > 0 ? "Increase (▲)" : netDiff < 0 ? "Decrease (▼)" : "No Change"),
        ],
      ];

      if (isBn) {
        setTranslatingProgress(65);
      }

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws["!cols"] = [
        { wch: 32 },
        { wch: 24 },
        { wch: 24 },
        { wch: 22 },
        { wch: 18 },
        { wch: 18 },
      ];

      applyExcelStyles(ws, isBn);

      const sheetName = isBn ? "পিরিয়ড তুলনা রিপোর্ট" : "Period Comparison";
      XLSX.utils.book_append_sheet(wb, ws, sheetName);

      const langTag = isBn ? "_Bangla" : "";
      const safeLabel = range.label.replace(/[^a-zA-Z0-9]+/g, "_");
      setTranslatingExcel(false);
      setTranslatingProgress(0);
      setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
      await new Promise((r) => setTimeout(r, 30));

      if (isPdf) {
        await exportReportToPdf({
          title: headerCompany,
          subtitle: reportTitle,
          filename: `CEW_Expense_Comparison_${mode}_${safeLabel}${langTag}.pdf`,
          sheets: [aoaToPdfSheet(rows, sheetName, [1, 2, 3, 4])],
          lang,
          orientation: "landscape",
        });
      } else {
        XLSX.writeFile(wb, `CEW_Expense_Comparison_${mode}_${safeLabel}${langTag}.xlsx`);
      }
    } catch (err) {
      console.error("Export comparison report error:", err);
      alert("Failed to export comparison table. Please try again.");
    } finally {
      setTranslatingExcel(false);
      setTranslatingProgress(0);
      setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
    }
  }

  // Comprehensive Multi-Sheet Salary Excel / PDF Report
  async function executeExportSalaryExcel(lang = "en", format = excelLangModal.format || "xlsx") {
    let salaryRows = filtered.filter((x) => x.category === "Salary");
    if (!salaryRows.length) {
      salaryRows = expenses.filter((x) => x.category === "Salary");
    }
    salaryRows.sort((a, b) => b.expense_date.localeCompare(a.expense_date));

    if (!salaryRows.length) {
      alert("No salary records found to export.");
      setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
      return;
    }

    const isBn = lang === "bn";
    const isPdf = format === "pdf";
    if (isBn || isPdf) {
      setTranslatingExcel(true);
      setTranslatingProgress(5);
    }

    try {
      const grandSalaryTotal = salaryRows.reduce((s, x) => s + x.amount, 0);
      const headerCompany = isBn ? "চৌধুরী ইঞ্জিনিয়ারিং ওয়ার্কস" : "CHOWDHURY ENGINEERING WORKS";
      const periodLabel = isBn ? translatePeriodLabel(range.label) : range.label;

      // 1. DATA SHEET: All Salary Transactions
      let txnSheetRows = [
        [headerCompany],
        [isBn ? "স্টাফ বেতন ও মজুরি পরিশোধ খতিয়ান" : "SALARY PAYMENT DISBURSEMENT LEDGER"],
        [isBn
          ? `সময়কাল: ${periodLabel} | মোট রেকর্ড: ${toBengaliDigits(salaryRows.length)} | সর্বমোট: ৳ ${toBengaliCurrency(grandSalaryTotal)}`
          : `Period: ${range.label} | Total Records: ${salaryRows.length} | Grand Total: BDT ${fmt(grandSalaryTotal)}`],
        [],
        isBn
          ? [
              "ক্রমিক",
              "পরিশোধের তারিখ",
              "মাস-বছর",
              "কর্মচারীর নাম",
              "পদবী / কাজের বিবরণ",
              "পেমেন্ট মাধ্যম",
              "প্রেরক ব্যাংক / মাধ্যম",
              "প্রাপক ব্যাংক / অ্যাকাউন্ট",
              "বেতনের পরিমাণ (টাকা)",
              "মন্তব্য / বিবরণ",
            ]
          : [
              "SL",
              "Payment Date",
              "Month-Year",
              "Employee Name",
              "Title / Designation",
              "Payment Method",
              "From Bank / Channel",
              "To Bank / Account",
              "Salary Amount (BDT)",
              "Note / Remarks",
            ],
        ...salaryRows.map((x, i) => {
          const d = fromStr(x.expense_date);
          const mLabel = isBn
            ? `${BN_MONTHS[d.getMonth()]} ${toBengaliDigits(d.getFullYear())}`
            : `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
          const empName = x.paid_to || x.title || (isBn ? "কর্মচারী" : "Employee");
          const titleVal = isBn ? (BN_TERMS[x.title] || x.title || "বেতন") : (x.title || "Salary");
          const methodVal = isBn ? (BN_TERMS[x.payment_method] || x.payment_method || "নগদ") : (x.payment_method || "Cash");
          return [
            isBn ? toBengaliDigits(i + 1) : i + 1,
            isBn ? toBengaliDigits(x.expense_date) : x.expense_date,
            mLabel,
            empName,
            titleVal,
            methodVal,
            x.from_bank || "-",
            x.to_bank || "-",
            isBn ? toBengaliCurrency(x.amount) : x.amount,
            x.note || "-",
          ];
        }),
        [],
        [isBn ? "সর্বমোট" : "TOTAL", "", "", "", "", "", "", "", isBn ? toBengaliCurrency(grandSalaryTotal) : grandSalaryTotal, ""],
      ];

      // 2. MONTH-WISE BREAKDOWN SHEET
      const monthMap = new Map();
      salaryRows.forEach((x) => {
        const mKey = x.expense_date.slice(0, 7);
        if (!monthMap.has(mKey)) {
          monthMap.set(mKey, { total: 0, cash: 0, bank: 0, persons: new Set() });
        }
        const entry = monthMap.get(mKey);
        entry.total += x.amount;
        if (x.payment_method === "Cash") entry.cash += x.amount;
        else entry.bank += x.amount;
        entry.persons.add((x.paid_to || x.title).trim());
      });

      let monthSheetRows = [
        [headerCompany],
        [isBn ? "বেতন রিপোর্ট: মাস ভিত্তিক সারসংক্ষেপ" : "SALARY REPORT: MONTH-WISE TOTAL BREAKDOWN"],
        [],
        isBn
          ? [
              "ক্রমিক",
              "মাস - বছর",
              "কর্মচারীর সংখ্যা",
              "নগদ প্রদান (টাকা)",
              "ব্যাংক / ডিজিটাল (টাকা)",
              "সর্বমোট বেতন (টাকা)",
            ]
          : [
              "SL",
              "Month - Year",
              "Employees Paid",
              "Cash Disbursed (BDT)",
              "Bank / Digital (BDT)",
              "Total Salary Amount (BDT)",
            ],
        ...Array.from(monthMap.entries())
          .sort((a, b) => b[0].localeCompare(a[0]))
          .map(([mKey, v], idx) => {
            const [yr, mo] = mKey.split("-").map(Number);
            const mLabel = isBn
              ? `${BN_MONTHS[mo - 1]} ${toBengaliDigits(yr)}`
              : `${MONTHS[mo - 1]} ${yr}`;
            return [
              isBn ? toBengaliDigits(idx + 1) : idx + 1,
              mLabel,
              isBn ? toBengaliDigits(v.persons.size) : v.persons.size,
              isBn ? toBengaliCurrency(v.cash) : v.cash,
              isBn ? toBengaliCurrency(v.bank) : v.bank,
              isBn ? toBengaliCurrency(v.total) : v.total,
            ];
          }),
        [],
        [
          isBn ? "সর্বমোট" : "GRAND TOTAL",
          "",
          isBn
            ? toBengaliDigits(Array.from(new Set(salaryRows.map((x) => (x.paid_to || x.title).trim()))).size)
            : Array.from(new Set(salaryRows.map((x) => (x.paid_to || x.title).trim()))).size,
          isBn
            ? toBengaliCurrency(salaryRows.filter((x) => x.payment_method === "Cash").reduce((s, x) => s + x.amount, 0))
            : salaryRows.filter((x) => x.payment_method === "Cash").reduce((s, x) => s + x.amount, 0),
          isBn
            ? toBengaliCurrency(salaryRows.filter((x) => x.payment_method !== "Cash").reduce((s, x) => s + x.amount, 0))
            : salaryRows.filter((x) => x.payment_method !== "Cash").reduce((s, x) => s + x.amount, 0),
          isBn ? toBengaliCurrency(grandSalaryTotal) : grandSalaryTotal,
        ],
      ];

      // 3. EMPLOYEE / NAME-WISE BREAKDOWN SHEET
      const empMap = new Map();
      salaryRows.forEach((x) => {
        const name = (x.paid_to || x.title).trim();
        if (!empMap.has(name)) {
          empMap.set(name, {
            name,
            total: 0,
            months: new Set(),
            methods: new Set(),
            lastDate: x.expense_date,
          });
        }
        const entry = empMap.get(name);
        entry.total += x.amount;
        entry.months.add(x.expense_date.slice(0, 7));
        entry.methods.add(x.payment_method || "Cash");
        if (x.expense_date > entry.lastDate) entry.lastDate = x.expense_date;
      });

      let empSheetRows = [
        [headerCompany],
        [isBn ? "বেতন রিপোর্ট: কর্মচারী ভিত্তিক সারসংক্ষেপ" : "SALARY REPORT: EMPLOYEE-WISE TOTAL BREAKDOWN"],
        [],
        isBn
          ? [
              "ক্রমিক",
              "কর্মচারীর নাম",
              "মাসের সংখ্যা",
              "পেমেন্ট মাধ্যম",
              "সর্বশেষ প্রদানের তারিখ",
              "মোট প্রদত্ত বেতন (টাকা)",
            ]
          : [
              "SL",
              "Employee Name",
              "Months Count",
              "Payment Method(s)",
              "Last Payment Date",
              "Total Salary Paid (BDT)",
            ],
        ...Array.from(empMap.values())
          .sort((a, b) => b.total - a.total)
          .map((e, idx) => [
            isBn ? toBengaliDigits(idx + 1) : idx + 1,
            e.name,
            isBn ? toBengaliDigits(e.months.size) : e.months.size,
            Array.from(e.methods).map((m) => isBn ? (BN_TERMS[m] || m) : m).join(", "),
            isBn ? toBengaliDigits(e.lastDate) : e.lastDate,
            isBn ? toBengaliCurrency(e.total) : e.total,
          ]),
        [],
        [isBn ? "সর্বমোট" : "GRAND TOTAL", "", "", "", "", isBn ? toBengaliCurrency(grandSalaryTotal) : grandSalaryTotal],
      ];

      // 4. DATE-WISE BREAKDOWN SHEET
      const dateMap = new Map();
      salaryRows.forEach((x) => {
        const dt = x.expense_date;
        if (!dateMap.has(dt)) {
          dateMap.set(dt, { total: 0, persons: new Set(), methods: new Set() });
        }
        const entry = dateMap.get(dt);
        entry.total += x.amount;
        entry.persons.add((x.paid_to || x.title).trim());
        entry.methods.add(x.payment_method || "Cash");
      });

      let dateSheetRows = [
        [headerCompany],
        [isBn ? "বেতন রিপোর্ট: তারিখ ভিত্তিক সারসংক্ষেপ" : "SALARY REPORT: DATE-WISE TOTAL BREAKDOWN"],
        [],
        isBn
          ? ["ক্রমিক", "পরিশোধের তারিখ", "বার / দিন", "প্রাপকের সংখ্যা", "পেমেন্ট মাধ্যম", "মোট প্রদত্ত পরিমাণ (টাকা)"]
          : ["SL", "Payment Date", "Day", "Persons Paid", "Payment Methods", "Total Amount Disbursed (BDT)"],
        ...Array.from(dateMap.entries())
          .sort((a, b) => b[0].localeCompare(a[0]))
          .map(([dt, v], idx) => {
            const d = fromStr(dt);
            return [
              isBn ? toBengaliDigits(idx + 1) : idx + 1,
              isBn ? toBengaliDigits(dt) : dt,
              isBn ? BN_DAYS[d.getDay()] : DAYS[d.getDay()],
              isBn ? toBengaliDigits(v.persons.size) : v.persons.size,
              Array.from(v.methods).map((m) => isBn ? (BN_TERMS[m] || m) : m).join(", "),
              isBn ? toBengaliCurrency(v.total) : v.total,
            ];
          }),
        [],
        [isBn ? "সর্বমোট" : "GRAND TOTAL", "", "", "", "", isBn ? toBengaliCurrency(grandSalaryTotal) : grandSalaryTotal],
      ];

      if (isBn) {
        setTranslatingProgress(15);
        txnSheetRows = await batchTranslateTable(txnSheetRows, (p) => setTranslatingProgress(Math.round(15 + p * 0.4)));
        monthSheetRows = await batchTranslateTable(monthSheetRows, (p) => setTranslatingProgress(Math.round(55 + p * 0.15)));
        empSheetRows = await batchTranslateTable(empSheetRows, (p) => setTranslatingProgress(Math.round(70 + p * 0.15)));
        dateSheetRows = await batchTranslateTable(dateSheetRows, (p) => setTranslatingProgress(Math.round(85 + p * 0.15)));
      }

      const wb = XLSX.utils.book_new();

      const wsTxn = XLSX.utils.aoa_to_sheet(txnSheetRows);
      wsTxn["!cols"] = [
        { wch: 8 },
        { wch: 16 },
        { wch: 20 },
        { wch: 25 },
        { wch: 25 },
        { wch: 16 },
        { wch: 22 },
        { wch: 22 },
        { wch: 20 },
        { wch: 30 },
      ];
      applyExcelStyles(wsTxn, isBn);
      XLSX.utils.book_append_sheet(wb, wsTxn, isBn ? "বেতন লেনদেন" : "Salary Transactions");

      const wsMonth = XLSX.utils.aoa_to_sheet(monthSheetRows);
      wsMonth["!cols"] = [{ wch: 8 }, { wch: 24 }, { wch: 18 }, { wch: 22 }, { wch: 22 }, { wch: 24 }];
      applyExcelStyles(wsMonth, isBn);
      XLSX.utils.book_append_sheet(wb, wsMonth, isBn ? "মাস ভিত্তিক" : "Month-wise Breakdown");

      const wsEmp = XLSX.utils.aoa_to_sheet(empSheetRows);
      wsEmp["!cols"] = [{ wch: 8 }, { wch: 28 }, { wch: 16 }, { wch: 24 }, { wch: 20 }, { wch: 24 }];
      applyExcelStyles(wsEmp, isBn);
      XLSX.utils.book_append_sheet(wb, wsEmp, isBn ? "কর্মচারী বিবরণ" : "Employee Summary");

      const wsDate = XLSX.utils.aoa_to_sheet(dateSheetRows);
      wsDate["!cols"] = [{ wch: 8 }, { wch: 18 }, { wch: 14 }, { wch: 18 }, { wch: 25 }, { wch: 26 }];
      applyExcelStyles(wsDate, isBn);
      XLSX.utils.book_append_sheet(wb, wsDate, isBn ? "তারিখ ভিত্তিক" : "Date-wise Breakdown");

      const langTag = isBn ? "_Bangla" : "";
      setTranslatingExcel(false);
      setTranslatingProgress(0);
      setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
      await new Promise((r) => setTimeout(r, 30));

      if (isPdf) {
        await exportReportToPdf({
          title: headerCompany,
          subtitle: isBn ? `বেতন ও স্টাফ রিপোর্ট (${periodLabel})` : `Staff & Salary Report (${range.label})`,
          filename: `CEW_Salary_Report_${today().replace(/-/g, "")}${langTag}.pdf`,
          sheets: [
            aoaToPdfSheet(txnSheetRows, isBn ? "বেতন লেনদেন" : "Salary Transactions", [8], [2, 6, 7, 9]),
            aoaToPdfSheet(monthSheetRows, isBn ? "মাস ভিত্তিক" : "Month-wise Breakdown", [5]),
            aoaToPdfSheet(empSheetRows, isBn ? "কর্মচারী বিবরণ" : "Employee Summary", [2, 5]),
            aoaToPdfSheet(dateSheetRows, isBn ? "তারিখ ভিত্তিক" : "Date-wise Breakdown", [3, 5]),
          ],
          lang,
          orientation: "landscape",
        });
      } else {
        XLSX.writeFile(wb, `CEW_Salary_Report_${today().replace(/-/g, "")}${langTag}.xlsx`);
      }
    } catch (err) {
      console.error("Export salary report error:", err);
      alert(`Failed to export Salary ${isPdf ? "PDF" : "Excel"}. Please try again.`);
    } finally {
      setTranslatingExcel(false);
      setTranslatingProgress(0);
      setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
    }
  }

  // Export Expense Accounts & Ledgers Top Sheet to Excel
  function exportAccountsTopSheetExcel(lang = "en") {
    if (!expenseAccounts.length) return;
    const isBn = lang === "bn";
    const rows = [
      [isBn ? "চৌধুরী ইঞ্জিনিয়ারিং ওয়ার্কস" : "CHOWDHURY ENGINEERING WORKS"],
      [isBn ? "খরচ খতিয়ান ও হিসাব খাত সারাংশ" : "EXPENSE ACCOUNTS & LEDGERS TOP SHEET"],
      [isBn ? `তৈরির তারিখ: ${today()} | মোট অ্যাকাউন্ট: ${toBengaliNumber(expenseAccounts.length)}` : `Generated: ${today()} | Total Accounts: ${expenseAccounts.length}`],
      [],
      isBn
        ? ["ক্রমিক", "অ্যাকাউন্ট / প্রাপকের নাম", "অ্যাকাউন্ট আইডি", "ফোন নম্বর", "খরচের খাত", "মোট এন্ট্রি", "মোট প্রদান (টাকা)", "সর্বশেষ লেনদেন"]
        : ["SL", "Account / Recipient Name", "Account ID", "Phone No.", "Expense Head", "Total Entries", "Total Paid (Tk)", "Last Activity"]
    ];

    let grandTotalPaid = 0;
    let grandTotalEntries = 0;

    expenseAccounts.forEach((acc, idx) => {
      const paid = Number(acc.total_paid || 0);
      const entries = Number(acc.total_entries || 0);
      grandTotalPaid += paid;
      grandTotalEntries += entries;
      rows.push([
        isBn ? toBengaliNumber(idx + 1) : idx + 1,
        acc.name || "",
        acc.account_id || "",
        acc.phone || "",
        acc.category || "General",
        isBn ? toBengaliNumber(entries) : entries,
        isBn ? toBengaliCurrency(paid) : paid,
        acc.last_activity || ""
      ]);
    });

    rows.push([]);
    rows.push([
      isBn ? "সর্বমোট" : "TOTAL",
      isBn ? `${toBengaliNumber(expenseAccounts.length)} টি অ্যাকাউন্ট` : `${expenseAccounts.length} Accounts`,
      "",
      "",
      "",
      isBn ? toBengaliNumber(grandTotalEntries) : grandTotalEntries,
      isBn ? toBengaliCurrency(grandTotalPaid) : grandTotalPaid,
      ""
    ]);

    const ws = XLSX.utils.aoa_to_sheet(rows);
    applyExcelStyles(ws, rows, 4);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, isBn ? "হিসাব সারাংশ" : "Accounts TopSheet");
    XLSX.writeFile(wb, `CEW_Expense_Accounts_TopSheet_${today().replace(/-/g, "")}_${lang}.xlsx`);
  }

  // Export Expense Accounts & Ledgers Top Sheet to PDF
  async function exportAccountsTopSheetPdf(lang = "en") {
    if (!expenseAccounts.length) return;
    const isBn = lang === "bn";
    const rows = [
      isBn
        ? ["ক্রমিক", "অ্যাকাউন্ট / প্রাপকের নাম", "অ্যাকাউন্ট আইডি", "ফোন নম্বর", "খরচের খাত", "মোট এন্ট্রি", "মোট প্রদান", "সর্বশেষ লেনদেন"]
        : ["SL", "Account / Recipient Name", "Account ID", "Phone No.", "Expense Head", "Entries", "Total Paid (Tk)", "Last Activity"]
    ];

    let grandTotalPaid = 0;
    let grandTotalEntries = 0;

    expenseAccounts.forEach((acc, idx) => {
      const paid = Number(acc.total_paid || 0);
      const entries = Number(acc.total_entries || 0);
      grandTotalPaid += paid;
      grandTotalEntries += entries;
      rows.push([
        isBn ? toBengaliNumber(idx + 1) : idx + 1,
        acc.name || "",
        acc.account_id || "",
        acc.phone || "-",
        acc.category || "General",
        isBn ? toBengaliNumber(entries) : entries,
        isBn ? `${toBengaliCurrency(paid)} টাকা` : `Tk ${fmt(paid)}`,
        acc.last_activity || "-"
      ]);
    });

    rows.push([
      isBn ? "সর্বমোট" : "TOTAL",
      isBn ? `${toBengaliNumber(expenseAccounts.length)} টি অ্যাকাউন্ট` : `${expenseAccounts.length} Accounts`,
      "",
      "",
      "",
      isBn ? toBengaliNumber(grandTotalEntries) : grandTotalEntries,
      isBn ? `${toBengaliCurrency(grandTotalPaid)} টাকা` : `Tk ${fmt(grandTotalPaid)}`,
      ""
    ]);

    try {
      await exportReportToPdf({
        title: isBn ? "চৌধুরী ইঞ্জিনিয়ারিং ওয়ার্কস" : "CHOWDHURY ENGINEERING WORKS",
        subtitle: isBn ? `খরচ খতিয়ান ও হিসাব খাত সারাংশ - ${today()}` : `EXPENSE ACCOUNTS & LEDGERS TOP SHEET - ${today()}`,
        filename: `CEW_Expense_Accounts_TopSheet_${today().replace(/-/g, "")}_${lang}.pdf`,
        sheets: [aoaToPdfSheet(rows, isBn ? "হিসাব সারাংশ" : "Accounts Top Sheet", [6])],
        lang: isBn ? "bn" : "en",
        orientation: "landscape",
      });
    } catch (e) {
      console.error("Failed to export PDF", e);
      alert("Failed to export PDF: " + e.message);
    }
  }

  // Export Single Account Ledger Statement to Excel
  function exportSingleAccountLedgerExcel(acc, ledgerItems, lang = "en") {
    if (!acc) return;
    const isBn = lang === "bn";
    const rows = [
      [isBn ? "চৌধুরী ইঞ্জিনিয়ারিং ওয়ার্কস" : "CHOWDHURY ENGINEERING WORKS"],
      [isBn ? `খরচ খতিয়ান বিবরণী - ${acc.name}` : `EXPENSE LEDGER STATEMENT - ${acc.name.toUpperCase()}`],
      [isBn ? `অ্যাকাউন্ট আইডি: ${acc.account_id} | ফোন: ${acc.phone || "প্রযোজ্য নয়"} | ক্যাটাগরি: ${acc.category || "General"}` : `Account ID: ${acc.account_id} | Phone: ${acc.phone || "N/A"} | Category: ${acc.category || "General"}`],
      [isBn ? `তৈরির তারিখ: ${today()} | মোট লেনদেন: ${toBengaliNumber(ledgerItems.length)}` : `Generated: ${today()} | Total Entries: ${ledgerItems.length}`],
      [],
      isBn
        ? ["ক্রমিক", "তারিখ", "বিবরণ / শিরোনাম", "ক্যাটাগরি", "পদ্ধতি", "পরিমাণ (টাকা)", "মন্তব্য"]
        : ["SL", "Date", "Expense Title / Purpose", "Category", "Payment Method", "Amount (Tk)", "Note"]
    ];

    let totalDisbursed = 0;
    const sorted = [...ledgerItems].sort((a, b) => a.expense_date.localeCompare(b.expense_date));

    sorted.forEach((item, idx) => {
      const amt = Number(item.amount || 0);
      totalDisbursed += amt;
      rows.push([
        isBn ? toBengaliNumber(idx + 1) : idx + 1,
        item.expense_date || "",
        item.title || "",
        item.category || "",
        isBn ? (BN_TERMS[item.payment_method] || item.payment_method || "নগদ") : (item.payment_method || ""),
        isBn ? toBengaliCurrency(amt) : amt,
        item.note || ""
      ]);
    });

    rows.push([]);
    rows.push([
      isBn ? "সর্বমোট প্রদান" : "TOTAL DISBURSED",
      "",
      "",
      "",
      "",
      isBn ? toBengaliCurrency(totalDisbursed) : totalDisbursed,
      ""
    ]);

    const ws = XLSX.utils.aoa_to_sheet(rows);
    applyExcelStyles(ws, rows, 5);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, isBn ? "খতিয়ান বিবরণী" : "Ledger Statement");
    const safeName = (acc.name || "account").replace(/[^a-zA-Z0-9\u0980-\u09FF]+/g, "_");
    XLSX.writeFile(wb, `CEW_Ledger_${acc.account_id}_${safeName}_${lang}.xlsx`);
  }

  // Export Single Account Ledger Statement to PDF
  async function exportSingleAccountLedgerPdf(acc, ledgerItems, lang = "en") {
    if (!acc) return;
    const isBn = lang === "bn";
    const rows = [
      isBn
        ? ["ক্রমিক", "তারিখ", "বিবরণ / শিরোনাম", "ক্যাটাগরি", "পদ্ধতি", "পরিমাণ", "মন্তব্য"]
        : ["SL", "Date", "Expense Title / Purpose", "Category", "Payment Method", "Amount (Tk)", "Note"]
    ];

    let totalDisbursed = 0;
    const sorted = [...ledgerItems].sort((a, b) => a.expense_date.localeCompare(b.expense_date));

    sorted.forEach((item, idx) => {
      const amt = Number(item.amount || 0);
      totalDisbursed += amt;
      rows.push([
        isBn ? toBengaliNumber(idx + 1) : idx + 1,
        item.expense_date || "",
        item.title || "",
        item.category || "",
        isBn ? (BN_TERMS[item.payment_method] || item.payment_method || "নগদ") : (item.payment_method || ""),
        isBn ? `${toBengaliCurrency(amt)} টাকা` : `Tk ${fmt(amt)}`,
        item.note || ""
      ]);
    });

    rows.push([
      isBn ? "সর্বমোট প্রদান" : "TOTAL DISBURSED",
      "",
      "",
      "",
      "",
      isBn ? `${toBengaliCurrency(totalDisbursed)} টাকা` : `Tk ${fmt(totalDisbursed)}`,
      ""
    ]);

    const safeName = (acc.name || "account").replace(/[^a-zA-Z0-9\u0980-\u09FF]+/g, "_");
    try {
      await exportReportToPdf({
        title: isBn ? "চৌধুরী ইঞ্জিনিয়ারিং ওয়ার্কস" : "CHOWDHURY ENGINEERING WORKS",
        subtitle: isBn ? `খরচ খতিয়ান - ${acc.name} (${acc.account_id}) | ফোন: ${acc.phone || "প্রযোজ্য নয়"}` : `EXPENSE LEDGER - ${acc.name} (${acc.account_id}) | Phone: ${acc.phone || "N/A"}`,
        filename: `CEW_Ledger_${acc.account_id}_${safeName}_${lang}.pdf`,
        sheets: [aoaToPdfSheet(rows, isBn ? "খতিয়ান বিবরণী" : "Ledger Statement", [5])],
        lang: isBn ? "bn" : "en",
        orientation: "portrait",
      });
    } catch (e) {
      console.error("Failed to export PDF", e);
      alert("Failed to export PDF: " + e.message);
    }
  }

  // Generate and download a sample Excel file template
  function downloadSampleTemplate() {
    const rows = [
      ["Date", "Title", "Category", "Paid To", "Method", "From Bank", "To Bank", "Amount", "Note"],
      ["2026-10-15", "Steel Rod Purchase", "Raw Material", "Arafat", "Bank", "Islami Bank", "City Bank", 35000, "500kg BSRM rod"],
      ["2026-10-14", "Truck Freight Fare", "Transport", "Karim Transport", "Cash", "", "", 3500, "Factory to project site"],
      ["2026-10-13", "Daily Labour Wages", "Labour / Wages", "Workshop Team", "Cash", "", "", 6000, "Daily wages 4 persons"],
      ["2026-10-12", "Office Tea & Snacks", "Food & Tea", "Local Store", "bKash", "", "", 450, "Weekly tea bill"],
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = [
      { wch: 12 },
      { wch: 25 },
      { wch: 16 },
      { wch: 20 },
      { wch: 10 },
      { wch: 16 },
      { wch: 16 },
      { wch: 12 },
      { wch: 30 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Expenses_Template");
    XLSX.writeFile(wb, "CEW_Expense_Import_Template.xlsx");
  }

  // Parse Excel Date helper
  function normalizeDate(val) {
    if (!val) return today();
    if (val instanceof Date && !isNaN(val.getTime())) {
      return toStr(val);
    }
    if (typeof val === "number") {
      // Excel serial date code
      const parsed = XLSX.SSF.parse_date_code(val);
      if (parsed) {
        return `${parsed.y}-${pad(parsed.m)}-${pad(parsed.d)}`;
      }
    }
    const s = String(val).trim();
    // Match YYYY-MM-DD
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) {
      const [y, m, d] = s.split("-").map(Number);
      return `${y}-${pad(m)}-${pad(d)}`;
    }
    // Match DD/MM/YYYY or DD-MM-YYYY
    const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmy) {
      return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`;
    }
    return today();
  }

  // Read and parse uploaded file (.xlsx, .xls, .csv)
  function handleFileSelected(file) {
    if (!file) return;
    setImportErr("");
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array", cellDates: true });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        if (!sheet) throw new Error("No sheet found in Excel file.");

        const json = XLSX.utils.sheet_to_json(sheet, { defval: "" });
        if (!json || json.length === 0) {
          throw new Error("No data rows found in Excel sheet.");
        }

        const clientMap = new Map();
        clients.forEach((c) => {
          if (c.name) clientMap.set(c.name.trim().toLowerCase(), c);
        });

        const parsedRows = [];
        let skipped = 0;

        json.forEach((row, idx) => {
          // Normalize column headers by lowercase trimming
          const keys = Object.keys(row);
          const findVal = (patterns) => {
            const foundKey = keys.find((k) => {
              const lower = k.trim().toLowerCase();
              return patterns.some((p) => lower.includes(p));
            });
            return foundKey ? row[foundKey] : "";
          };

          const rawTitle = findVal(["title", "expense title", "particulars", "description", "বিবরণ", "নাম"]);
          const rawAmount = findVal(["amount", "tk", "taka", "টাকা", "পরিমাণ"]);
          const cleanAmount = typeof rawAmount === "number" ? rawAmount : parseFloat(String(rawAmount).replace(/[^0-9.-]/g, ""));

          if (!rawTitle || isNaN(cleanAmount) || cleanAmount <= 0) {
            skipped++;
            return;
          }

          const rawDate = findVal(["date", "expense date", "তারিখ"]);
          const rawCat = findVal(["category", "ক্যাটাগরি", "খাত"]);
          const rawPaidTo = findVal(["paid to", "paid_to", "supplier", "dealer", "party", "person", "কাকে প্রদান"]);
          const rawMethod = findVal(["method", "payment method", "মাধ্যম"]);
          const rawFromBank = findVal(["from bank", "from", "from account"]);
          const rawToBank = findVal(["to bank", "to", "to account"]);
          const rawNote = findVal(["note", "remarks", "মন্তব্য"]);

          // Match category
          let matchedCat = CATEGORIES.find((c) => c.toLowerCase() === String(rawCat).trim().toLowerCase());
          if (!matchedCat) matchedCat = "Other";

          // Match payment method
          let matchedMethod = "Cash";
          const mLower = String(rawMethod).trim().toLowerCase();
          if (mLower.includes("bank")) matchedMethod = "Bank";
          else if (mLower.includes("bkash")) matchedMethod = "bKash";
          else if (mLower.includes("nagad")) matchedMethod = "Nagad";
          else if (mLower.includes("cheque")) matchedMethod = "Cheque";
          else if (mLower.includes("cash")) matchedMethod = "Cash";
          else if (rawFromBank || rawToBank) matchedMethod = "Bank";

          const paidToTrimmed = String(rawPaidTo).trim();
          const existingClient = clientMap.get(paidToTrimmed.toLowerCase());

          parsedRows.push({
            sl: idx + 1,
            date: normalizeDate(rawDate),
            title: String(rawTitle).trim(),
            category: matchedCat,
            amount: cleanAmount,
            paid_to: paidToTrimmed,
            payment_method: matchedMethod,
            from_bank: String(rawFromBank).trim(),
            to_bank: String(rawToBank).trim(),
            note: String(rawNote).trim(),
            isDealerOrSupplier: Boolean(existingClient),
            clientType: existingClient?.type || "supplier",
          });
        });

        if (parsedRows.length === 0) {
          throw new Error("Could not find any rows with valid Title and Amount.");
        }

        const previewTotal = parsedRows.reduce((s, r) => s + r.amount, 0);
        setImportPreview({
          fileName: file.name,
          rows: parsedRows,
          totalAmount: previewTotal,
          skipped,
        });
      } catch (err) {
        setImportErr(err.message || "Failed to parse Excel file.");
        setImportPreview(null);
      }
    };

    reader.readAsArrayBuffer(file);
  }

  // Execute Bulk Import
  async function handleExecuteImport() {
    if (!importPreview || !importPreview.rows.length) return;
    setImportBusy(true);
    setImportErr("");

    try {
      const payload = {
        items: importPreview.rows.map((r) => ({
          expense_date: r.date,
          title: r.title,
          category: r.category,
          amount: r.amount,
          payment_method: r.payment_method,
          from_bank: r.from_bank,
          to_bank: r.to_bank,
          paid_to: r.paid_to,
          sync_to_ledger: Boolean(importSyncToLedger && r.paid_to && r.category !== "Salary"),
          client_type: r.clientType || "supplier",
          note: r.note,
        })),
      };

      const res = await fetch("/api/expenses/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) return router.replace("/");
      const data = await res.json();

      if (!res.ok) {
        setImportErr(data.error || "Failed to import expenses.");
      } else {
        const syncMsg = data.synced > 0 ? ` (${data.synced} payments synced to Purchase ledger)` : "";
        setOk(`Successfully imported ${data.imported} expenses${syncMsg}!`);
        setShowImportModal(false);
        setImportPreview(null);
        await load();
        await loadClients();
      }
    } catch (e) {
      setImportErr(e.message || "Network error occurred during import.");
    } finally {
      setImportBusy(false);
    }
  }

  return (
    <main className="be-wrapper">
      <header className="be-header">
        <div className="be-brand">
          <div className="be-title-box">
            <h1>Expense</h1>
            <p>Daily, Weekly, Monthly &amp; Yearly Expenses</p>
          </div>
        </div>
        <nav className="be-nav-actions">
          <TopPageNav active="expense" />
          <Link href="/" className="be-nav-btn" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <HomeIcon size={14} /> Home
          </Link>
        </nav>
      </header>

      {/* Top Filter Bar (Synchronized with Expense Table) */}
      <div className="ex-kpi-filter-bar">
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span className="ex-kpi-filter-label">
            <BarChartIcon size={15} style={{ color: "#2563eb" }} /> Filter Period:
          </span>
          <div className="be-duration-group">
            {MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                className={`be-duration-btn ${mode === m.key ? "active" : ""}`}
                onClick={() => {
                  setMode(m.key);
                  if (m.key === "week") {
                    setRef(weekStart(ref || today()));
                  }
                }}
              >
                {m.key === "all" ? "All Time" : m.label}
              </button>
            ))}
          </div>
        </div>

        {mode !== "all" && (
          <div className="ex-nav-group">
            <button
              type="button"
              className="ex-arrow"
              onClick={() => setRef(shiftRef(mode, ref, -1))}
              aria-label="Previous"
              title="Previous period"
            >
              <ChevronLeftIcon size={12} />
            </button>
            <span
              className="ex-range-label"
              style={{
                fontSize: "0.85rem",
                fontWeight: 700,
                color: "#1e3a8a",
                background: "#f8fafc",
                padding: "5px 12px",
                borderRadius: 7,
                border: "1px solid #e2e8f0",
                minWidth: 160,
                textAlign: "center",
              }}
            >
              {range.label}
            </span>
            <button
              type="button"
              className="ex-arrow"
              onClick={() => setRef(shiftRef(mode, ref, 1))}
              aria-label="Next"
              title="Next period"
            >
              <ChevronRightIcon size={12} />
            </button>
            <button
              type="button"
              className="be-nav-btn"
              style={{ fontSize: "0.76rem", padding: "4px 10px" }}
              onClick={() => {
                if (mode === "week") {
                  setRef(weekStart(today()));
                } else {
                  setRef(today());
                }
              }}
            >
              Current
            </button>
            <input
              type="date"
              className="be-input"
              style={{ width: 125, padding: "3px 6px", fontSize: "0.76rem", height: 28 }}
              value={ref}
              onChange={(e) => {
                if (!e.target.value) return;
                if (mode === "week") {
                  setRef(weekStart(e.target.value));
                } else {
                  setRef(e.target.value);
                }
              }}
              aria-label="Jump to date"
            />
          </div>
        )}
      </div>

      {/* KPI */}
      <section className="be-stats-grid">
        <div className="be-stat-card">
          <span className="label">Business Expense • {kpiRange.label}</span>
          <span className="val">{initialLoading ? <span className="cew-skeleton-pill" /> : `Tk. ${fmt(kpiActualExpense)}`}</span>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4, fontSize: "0.76rem", fontWeight: 600, color: "#64748b" }}>
            <span>Bank: <span style={{ color: "#0f172a", fontWeight: 700 }}>Tk. {fmt(kpiBankExpense)}</span></span>
            <span style={{ color: "#cbd5e1" }}>•</span>
            <span>Cash: <span style={{ color: "#0f172a", fontWeight: 700 }}>Tk. {fmt(kpiCashExpense)}</span></span>
          </div>
        </div>
        <div className="be-stat-card deposit">
          <span className="label">Bank Deposits • {kpiRange.label}</span>
          <span className="val">{initialLoading ? <span className="cew-skeleton-pill" /> : `Tk. ${fmt(kpiDeposits)}`}</span>
        </div>
        <div className="be-stat-card bank">
          <span className="label">Live Bank Balance (Net)</span>
          <span className="val">{initialLoading ? <span className="cew-skeleton-pill" /> : `Tk. ${fmt(bankAccountSummary.netBalance)}`}</span>
        </div>
        <div className="be-stat-card inflow" style={{ background: "#eff6ff", borderColor: "#bfdbfe" }}>
          <span className="label" style={{ color: "#1e40af" }}>
            Cash Inflow • {kpiRange.label}
          </span>
          <span className="val" style={{ color: "#1d4ed8" }}>
            {initialLoading ? <span className="cew-skeleton-pill" /> : `Tk. ${fmt(kpiMode === "all" ? kpiCashSummary.allTimeSalesCash : kpiCashSummary.periodSalesCash)}`}
          </span>
        </div>
        <div className="be-stat-card cash" style={{ background: "#f0fdf4", borderColor: "#bbf7d0" }}>
          <span className="label" style={{ color: "#166534" }}>
            Cash in Hand • {kpiRange.label}
          </span>
          <span className="val" style={{ color: (kpiMode === "all" ? kpiCashSummary.allTimeNetCashInHand : kpiCashSummary.totalClosingCashInHand) >= 0 ? "#15803d" : "#b91c1c" }}>
            {initialLoading ? <span className="cew-skeleton-pill" /> : `Tk. ${fmt(kpiMode === "all" ? kpiCashSummary.allTimeNetCashInHand : kpiCashSummary.totalClosingCashInHand)}`}
          </span>
          {kpiMode !== "all" && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4, fontSize: "0.75rem", fontWeight: 600, color: "#64748b", flexWrap: "wrap" }}>
              <span>Prev: <span style={{ color: "#0f172a", fontWeight: 700 }}>৳ {fmt(kpiCashSummary.prevCashInHand)}</span></span>
              <span style={{ color: "#cbd5e1" }}>•</span>
              <span>
                {kpiMode === "daily" ? "Today" : "Period"}:{" "}
                <span style={{ color: kpiCashSummary.periodNetCash >= 0 ? "#15803d" : "#b91c1c", fontWeight: 700 }}>
                  {kpiCashSummary.periodNetCash >= 0 ? "+" : "-"}৳ {fmt(Math.abs(kpiCashSummary.periodNetCash))}
                </span>
              </span>
            </div>
          )}
        </div>
      </section>


      {/* Entry form */}
      <section className="be-card">
        <div className="be-card-header">
          <h2 className="be-card-title">New Expense Entry</h2>
          <span style={{ fontSize: "0.82rem", color: "var(--be-text-muted)" }}>
            Record business costs and seamlessly sync dealer &amp; supplier ledger payments
          </span>
        </div>

        {err && (
          <div style={{ background: "#fee2e2", color: "#b91c1c", padding: "10px 14px", borderRadius: 8, marginBottom: 16, fontSize: "0.88rem", fontWeight: 600 }}>
            {err}
          </div>
        )}
        {ok && (
          <div style={{ background: "#ecfdf5", color: "#065f46", padding: "10px 14px", borderRadius: 8, marginBottom: 16, fontSize: "0.88rem", fontWeight: 600 }}>
            {ok}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Row 1 */}
          <div className="be-grid-4" style={{ marginBottom: 14 }}>
            <div className="be-field-group">
              <label htmlFor="ex-date">Date <span className="req">*</span></label>
              <input id="ex-date" type="date" className="be-input" value={form.expense_date} required
                onChange={(e) => setForm({ ...form, expense_date: e.target.value })} />
            </div>
            <div className="be-field-group">
              <label htmlFor="ex-title">Expense Title <span className="req">*</span></label>
              <input id="ex-title" className="be-input" placeholder="e.g. Truck fare, Worker wages, Steel purchase" value={form.title} required
                onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="be-field-group">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                <label htmlFor="ex-cat">Category</label>
                <button
                  type="button"
                  onClick={() => setAddingCatOpen((v) => !v)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#2563eb",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  {addingCatOpen ? "Cancel" : "+ New Category"}
                </button>
              </div>
              {addingCatOpen ? (
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    type="text"
                    className="be-input"
                    placeholder="New category name..."
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSaveNewCategory("create");
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={newCatBusy || !newCatName.trim()}
                    onClick={() => handleSaveNewCategory("create")}
                    style={{
                      padding: "0 12px",
                      borderRadius: 8,
                      border: "none",
                      background: "#2563eb",
                      color: "#fff",
                      fontWeight: 700,
                      fontSize: "0.78rem",
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {newCatBusy ? "..." : "Add"}
                  </button>
                </div>
              ) : (
                <select id="ex-cat" className="be-input" value={form.category}
                  onChange={(e) => handleCategoryChange(e.target.value)}>
                  {allCategories.map((c) => <option key={c}>{c}</option>)}
                </select>
              )}
            </div>
            <div className="be-field-group">
              <label htmlFor="ex-amount">Amount (৳) <span className="req">*</span></label>
              <input id="ex-amount" type="number" min="0" step="any" className="be-input" placeholder="0.00" value={form.amount} required
                onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </div>
          </div>

          {/* Row 2 */}
          <div className="be-grid-4" style={{ marginBottom: 14 }}>
            <div className="be-field-group">
              <label htmlFor="ex-method">Payment Method</label>
              <select id="ex-method" className="be-input" value={form.payment_method}
                onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
                {METHODS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>

            {/* Paid To with searchable dropdown */}
            <div className="be-field-group" ref={paidToRef}>
              <label htmlFor="ex-paidto">
                {isStaffExpense
                  ? "Staff / Employee (Salary)"
                  : isSupplierPayment
                    ? "Supplier / Dealer Name"
                    : isDepositCategory(form.category)
                      ? "Deposited Bank Name / Account"
                      : "Paid To"}
              </label>
              <div className="ex-paidto-wrap">
                <input
                  id="ex-paidto"
                  className="be-input"
                  placeholder={
                    isStaffExpense
                      ? "Select staff (e.g. Shamim Accounts, Ikram...) or type name..."
                      : isSupplierPayment
                        ? "Select dealer / supplier (e.g. BSRM, Mujahid Dealer...) or type name..."
                        : isDepositCategory(form.category)
                          ? "Select bank (e.g. Islami Bank, City Bank...) or type bank name..."
                          : "e.g. Local store, Pump, Station, Driver, Self..."
                  }
                  value={form.paid_to}
                  autoComplete="off"
                  onFocus={() => {
                    setShowDropdown(true);
                  }}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedAccountId(null);
                    setForm((prev) => {
                      let nextTitle = prev.title;
                      let nextToBank = prev.to_bank;
                      if (isStaffExpense) {
                        if (!prev.title || prev.title.startsWith("Salary -") || prev.title === "Staff Salary") {
                          nextTitle = val.trim() ? `Salary - ${val.trim()}` : `Staff Salary`;
                        }
                      } else if (isSupplierPayment) {
                        if (!prev.title || prev.title.startsWith("Supplier Payment -") || prev.title === "Supplier Payment") {
                          nextTitle = val.trim() ? `Supplier Payment - ${val.trim()}` : "Supplier Payment";
                        }
                      } else if (isDepositCategory(prev.category)) {
                        nextToBank = val;
                        if (!prev.title || prev.title === "Bank Deposit" || prev.title.startsWith("Bank Deposit -")) {
                          nextTitle = val.trim() ? `Bank Deposit - ${val.trim()}` : "Bank Deposit";
                        }
                      }
                      return {
                        ...prev,
                        paid_to: val,
                        to_bank: nextToBank,
                        title: nextTitle,
                      };
                    });
                    setShowDropdown(true);
                  }}
                />
                {showDropdown && (
                  <div className="ex-dropdown" style={{ maxHeight: 260 }}>
                    {isStaffExpense ? (
                      <>
                        <div className="ex-dropdown-header">
                          Company Staff List ({filteredStaff.length})
                        </div>
                        {filteredStaff.length === 0 ? (
                          <div className="ex-dropdown-empty">
                            No matching staff in list. You can add them below.
                          </div>
                        ) : (
                          filteredStaff.map((st) => (
                            <div
                              key={st}
                              className={`ex-dropdown-item ${form.paid_to.trim().toLowerCase() === st.toLowerCase() ? "active" : ""}`}
                              onClick={() => handleSelectStaff(st)}
                            >
                              <span style={{ fontWeight: 600 }}>{st}</span>
                              <span className="ex-tag-staff">Staff</span>
                            </div>
                          ))
                        )}
                        {form.paid_to.trim() &&
                          !allStaff.some(
                            (s) => s.toLowerCase() === form.paid_to.trim().toLowerCase()
                          ) && (
                            <div
                              className="ex-dropdown-item"
                              style={{
                                background: "#fdf2f8",
                                color: "#be185d",
                                borderTop: "1px dashed #fbcfe8",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                              onClick={() => handleAddCustomStaff(form.paid_to.trim())}
                            >
                              <span>+ Add "{form.paid_to.trim()}" as new Staff</span>
                              <span className="ex-tag-staff">New</span>
                            </div>
                          )}
                      </>
                    ) : isSupplierPayment ? (
                      <>
                        <div className="ex-dropdown-header">
                          Dealer &amp; Supplier List ({filteredClients.length})
                        </div>
                        {filteredClients.length === 0 ? (
                          <div className="ex-dropdown-empty">
                            No matching dealer or supplier. You can still use this as a free name.
                          </div>
                        ) : (
                          filteredClients.map((c) => {
                            const isSup = c.type === "supplier" || c.type === "client";
                            return (
                              <div
                                key={c.name}
                                className={`ex-dropdown-item ${form.paid_to === c.name ? "active" : ""}`}
                                onClick={() => handleSelectClient(c)}
                              >
                                <span style={{ fontWeight: 600 }}>{c.name}</span>
                                <span className={isSup ? "ex-tag-supplier" : "ex-tag-dealer"}>
                                  {isSup ? "Supplier" : "Dealer"}
                                </span>
                              </div>
                            );
                          })
                        )}
                      </>
                    ) : isDepositCategory(form.category) ? (
                      <>
                        <div className="ex-dropdown-header">
                          Popular Bangladesh Banks ({filteredBanks.length})
                        </div>
                        {filteredBanks.length === 0 ? (
                          <div className="ex-dropdown-empty">
                            No matching bank. You can still type any bank name.
                          </div>
                        ) : (
                          filteredBanks.map((b) => (
                            <div
                              key={b}
                              className={`ex-dropdown-item ${form.paid_to.trim().toLowerCase() === b.toLowerCase() ? "active" : ""}`}
                              onClick={() => handleSelectBank(b)}
                            >
                              <span style={{ fontWeight: 600 }}>{b}</span>
                              <span className="ex-method-pill bank" style={{ fontSize: "0.72rem" }}>Bank</span>
                            </div>
                          ))
                        )}
                        {form.paid_to.trim() &&
                          !POPULAR_BANKS.some(
                            (b) => b.toLowerCase() === form.paid_to.trim().toLowerCase()
                          ) && (
                            <div
                              className="ex-dropdown-item"
                              style={{
                                background: "#eff6ff",
                                color: "#1e40af",
                                borderTop: "1px dashed #bfdbfe",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                              onClick={() => handleSelectBank(form.paid_to.trim())}
                            >
                              <span>+ Use "{form.paid_to.trim()}" as Bank</span>
                              <span className="ex-method-pill bank" style={{ fontSize: "0.72rem" }}>Custom</span>
                            </div>
                          )}
                      </>
                    ) : (
                      <>
                        <div className="ex-dropdown-header">
                          Expense Accounts &amp; Ledgers ({filteredExpenseAccounts.length})
                        </div>
                        {filteredExpenseAccounts.length === 0 ? (
                          <div className="ex-dropdown-empty">
                            No saved account found. Type name to create.
                          </div>
                        ) : (
                          filteredExpenseAccounts.map((acc) => (
                            <div
                              key={acc.account_id}
                              className={`ex-dropdown-item ${form.paid_to.trim().toLowerCase() === acc.name.toLowerCase() ? "active" : ""}`}
                              onClick={() => handleSelectExpenseAccount(acc)}
                              style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
                            >
                              <div>
                                <span style={{ fontWeight: 700, color: "#1e293b" }}>{acc.name}</span>
                                <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 2, fontSize: "0.72rem", color: "#64748b" }}>
                                  <span className="ex-acc-badge">{acc.account_id}</span>
                                  {acc.phone && <span>Phone: {acc.phone}</span>}
                                  {acc.category && <span style={{ color: "#0369a1" }}>• {acc.category}</span>}
                                </div>
                              </div>
                              <div style={{ textAlign: "right" }}>
                                <div style={{ fontWeight: 700, fontSize: "0.82rem", color: "var(--be-primary, #8b1515)" }}>
                                  ৳ {fmt(acc.total_paid || 0)}
                                </div>
                                <div style={{ fontSize: "0.7rem", color: "#94a3b8" }}>{acc.total_entries || 0} entries</div>
                              </div>
                            </div>
                          ))
                        )}
                        {form.paid_to.trim() &&
                          !expenseAccounts.some(
                            (a) => a.name.toLowerCase() === form.paid_to.trim().toLowerCase()
                          ) && (
                            <div
                              className="ex-dropdown-item"
                              style={{
                                background: "#fef2f2",
                                color: "#991b1b",
                                borderTop: "1px dashed #fecaca",
                                fontWeight: 600,
                                cursor: "pointer",
                                padding: "8px 12px",
                              }}
                              onClick={() => {
                                setSyncAccount(true);
                                setShowDropdown(false);
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <span>+ Save <strong>"{form.paid_to.trim()}"</strong> as new Account</span>
                              </div>
                              <div style={{ fontSize: "0.72rem", color: "#b91c1c", fontWeight: 400, marginTop: 2 }}>
                                {form.phone?.trim() && form.phone.trim().replace(/\D/g, "").length >= 6
                                  ? `Will create Account ID: ACC-${form.phone.trim().replace(/\D/g, "")}`
                                  : `Will create sequential Account ID (e.g. ACC-1001)`}
                              </div>
                            </div>
                          )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="be-field-group">
              <label htmlFor="ex-phone">Phone No.</label>
              <input
                id="ex-phone"
                type="tel"
                className="be-input"
                placeholder="e.g. 01712345678"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>

            <div className="be-field-group">
              <label htmlFor="ex-note">Note</label>
              <input id="ex-note" className="be-input" placeholder="Optional remarks" value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </div>
          </div>

          {/* Conditional Bank Fields: From Bank & To Bank (only for general bank payments, not Bank Deposit) */}
          {form.payment_method === "Bank" && !isDepositCategory(form.category) && (
            <div className="ex-bank-grid">
              <div className="be-field-group" ref={fromBankRef}>
                <label htmlFor="ex-from-bank">
                  From Bank / Account <span className="req">*</span>
                </label>
                <div className="ex-paidto-wrap">
                  <input
                    id="ex-from-bank"
                    className="be-input"
                    placeholder="Select bank or type account details..."
                    value={form.from_bank}
                    required
                    autoComplete="off"
                    onFocus={() => setShowFromBankDropdown(true)}
                    onChange={(e) => {
                      setForm({ ...form, from_bank: e.target.value });
                      setShowFromBankDropdown(true);
                    }}
                  />
                  {showFromBankDropdown && (
                    <div className="ex-dropdown" style={{ maxHeight: 220 }}>
                      <div className="ex-dropdown-header">
                        Select Bank ({filteredFromBanks.length})
                      </div>
                      {filteredFromBanks.length === 0 ? (
                        <div className="ex-dropdown-empty">
                          No matching preset bank. Your custom typed text will be saved.
                        </div>
                      ) : (
                        filteredFromBanks.map((b) => (
                          <div
                            key={b}
                            className={`ex-dropdown-item ${(form.from_bank || "").trim().toLowerCase() === b.toLowerCase() ? "active" : ""}`}
                            onClick={() => {
                              setForm((prev) => ({ ...prev, from_bank: b }));
                              setShowFromBankDropdown(false);
                            }}
                          >
                            <span style={{ fontWeight: 600 }}>{b}</span>
                            <span className="ex-method-pill bank" style={{ fontSize: "0.72rem" }}>Bank</span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="be-field-group" ref={toBankRef}>
                <label htmlFor="ex-to-bank">
                  To Bank / Account <span className="req">*</span>
                </label>
                <div className="ex-paidto-wrap">
                  <input
                    id="ex-to-bank"
                    className="be-input"
                    placeholder="Select bank or type account details..."
                    value={form.to_bank}
                    required
                    autoComplete="off"
                    onFocus={() => setShowToBankDropdown(true)}
                    onChange={(e) => {
                      setForm({ ...form, to_bank: e.target.value });
                      setShowToBankDropdown(true);
                    }}
                  />
                  {showToBankDropdown && (
                    <div className="ex-dropdown" style={{ maxHeight: 220 }}>
                      <div className="ex-dropdown-header">
                        Select Bank ({filteredToBanks.length})
                      </div>
                      {filteredToBanks.length === 0 ? (
                        <div className="ex-dropdown-empty">
                          No matching preset bank. Your custom typed text will be saved.
                        </div>
                      ) : (
                        filteredToBanks.map((b) => (
                          <div
                            key={b}
                            className={`ex-dropdown-item ${(form.to_bank || "").trim().toLowerCase() === b.toLowerCase() ? "active" : ""}`}
                            onClick={() => {
                              setForm((prev) => ({ ...prev, to_bank: b }));
                              setShowToBankDropdown(false);
                            }}
                          >
                            <span style={{ fontWeight: 600 }}>{b}</span>
                            <span className="ex-method-pill bank" style={{ fontSize: "0.72rem" }}>Bank</span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Bank Deposit Notification Banner */}
          {isDepositCategory(form.category) && (
            <div className="ex-sync-box" style={{ background: "#f0fdf4", borderColor: "#bbf7d0" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ color: "#166534", fontSize: "0.88rem" }}>
                  <strong>Bank Deposit (Fund Movement):</strong> Deposited to <strong>{form.paid_to.trim() || "Bank"}</strong>. This will be credited to your <strong>Live Bank Balance</strong> and is <strong>excluded from actual business expenses</strong> to prevent double counting.
                </span>
              </div>
              <span className="ex-tag-supplier" style={{ background: "#dcfce7", color: "#15803d" }}>Fund Deposit</span>
            </div>
          )}

          {/* Staff Payroll Notification Banner (Only for Salary, NOT for Overtime) */}
          {isStaffExpense && form.paid_to.trim() && (
            <div className="ex-sync-box" style={{ background: "#fdf2f8", borderColor: "#fbcfe8" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ color: "#831843", fontSize: "0.88rem" }}>
                  <strong>Internal Staff Record (Salary):</strong> Payment to <strong>{form.paid_to.trim()}</strong> is recorded for the <strong>Salary &amp; Staff Report</strong>.
                  <span style={{ display: "block", fontSize: "0.78rem", color: "#9d174d", marginTop: 2 }}>
                    (Internal staff records are kept completely separate and will never affect Dealer / Supplier Purchase ledger).
                  </span>
                </span>
              </div>
              <span className="ex-tag-staff">Staff Payroll</span>
            </div>
          )}

          {/* Sync to Ledger Notification Banner for Non-Staff and Non-Deposit */}
          {!isStaffExpense && !isDepositCategory(form.category) && form.paid_to.trim() && (
            matchedClient ? (
              <div className="ex-sync-box">
                <label className="ex-sync-label">
                  <input
                    type="checkbox"
                    checked={syncToLedger}
                    onChange={(e) => setSyncToLedger(e.target.checked)}
                  />
                  <span>
                    <strong>Sync to Purchase Ledger:</strong> Record this expense as a <strong>Payment (৳ {fmt(form.amount || 0)})</strong> in{" "}
                    <strong>{matchedClient.name}</strong> ({matchedClient.type === "dealer" ? "Dealer" : "Supplier"})'s ledger.
                  </span>
                </label>
                <span className={matchedClient.type === "dealer" ? "ex-tag-dealer" : "ex-tag-supplier"}>
                  {matchedClient.type === "dealer" ? "Dealer Account" : "Supplier Account"}
                </span>
              </div>
            ) : isSupplierPayment ? (
              <div className="ex-sync-box manual-prompt">
                <label className="ex-sync-label">
                  <input
                    type="checkbox"
                    checked={syncToLedger}
                    onChange={(e) => setSyncToLedger(e.target.checked)}
                  />
                  <span>
                    Add <strong>"{form.paid_to.trim()}"</strong> as a new entity and sync to Purchase as:
                  </span>
                </label>
                {syncToLedger && (
                  <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                    <button
                      type="button"
                      className={`be-duration-btn ${customClientType === "supplier" ? "active" : ""}`}
                      style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                      onClick={() => setCustomClientType("supplier")}
                    >
                      Supplier
                    </button>
                    <button
                      type="button"
                      className={`be-duration-btn ${customClientType === "dealer" ? "active" : ""}`}
                      style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                      onClick={() => setCustomClientType("dealer")}
                    >
                      Dealer
                    </button>
                  </div>
                )}
              </div>
            ) : null
          )}

          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            marginTop: 18,
            paddingTop: 14,
            borderTop: "1px solid #f1f5f9"
          }}>
            <button id="ex-save" type="submit" className="be-btn be-btn-primary" disabled={busy}
              style={{ padding: "10px 24px", borderRadius: 8, fontWeight: 700, border: "none", cursor: "pointer" }}>
              {busy ? "Saving..." : "Save Expense"}
            </button>

            {/* Checkbox on bottom right */}
            <label style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              cursor: "pointer",
              userSelect: "none",
              padding: "8px 14px",
              borderRadius: 8,
              background: syncAccount ? "rgba(139, 21, 21, 0.05)" : "#f8fafc",
              border: syncAccount ? "1px solid rgba(139, 21, 21, 0.25)" : "1px solid #e2e8f0",
              transition: "all 0.15s ease"
            }}>
              <input
                type="checkbox"
                checked={syncAccount}
                onChange={(e) => setSyncAccount(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: "var(--be-primary, #8b1515)", cursor: "pointer" }}
              />
              <span style={{ fontSize: "0.86rem", fontWeight: 700, color: syncAccount ? "var(--be-primary, #8b1515)" : "#475569" }}>
                Save &amp; Sync as Ledger Account
              </span>
              <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                {form.phone?.trim() && form.phone.trim().replace(/\D/g, "").length >= 6
                  ? `(ID: ACC-${form.phone.trim().replace(/\D/g, "")})`
                  : `(Auto ID & Dropdown Sync)`}
              </span>
            </label>
          </div>
        </form>
      </section>

      {/* Monthly Bills Due Reminder Banner */}
      {dueWarningBills.length > 0 && (
        <div
          style={{
            marginBottom: 14,
            background: "#fffbeb",
            border: "1.5px solid #f59e0b",
            borderRadius: 12,
            padding: "12px 16px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div>
            <div style={{ fontWeight: 800, fontSize: "0.9rem", color: "#92400e" }}>
              Monthly Fixed Bills Due Reminder ({dueWarningBills.length})
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
              {dueWarningBills.map((b) => (
                <div
                  key={b.id}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    background: b.isOverdue ? "#fef2f2" : "#ffffff",
                    border: `1px solid ${b.isOverdue ? "#fca5a5" : "#fcd34d"}`,
                    borderRadius: 8,
                    padding: "5px 10px",
                    fontSize: "0.8rem",
                  }}
                >
                  <span style={{ fontWeight: 700, color: "#0f172a" }}>{b.title}</span>
                  <span style={{ fontWeight: 700, color: b.isOverdue ? "#dc2626" : "#b45309", fontSize: "0.74rem" }}>
                    {b.isOverdue
                      ? `Overdue (${b.due_day}th)`
                      : b.daysLeft === 0
                      ? "Due Today!"
                      : `${b.daysLeft}d left (${b.due_day}th)`}
                  </span>
                  <button
                    type="button"
                    onClick={() => openPayRecurringModal(b)}
                    style={{
                      padding: "2px 8px",
                      borderRadius: 6,
                      border: "none",
                      background: b.isOverdue ? "#dc2626" : "#d97706",
                      color: "#fff",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Pay Now
                  </button>
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRecordsTab("monthly")}
            className="be-nav-btn"
            style={{ fontSize: "0.78rem", whiteSpace: "nowrap" }}
          >
            View All Monthly Bills
          </button>
        </div>
      )}

      {/* Records & Expense Accounts Top Sheet */}
      <section className="be-card">
        <div className="be-card-header" style={{ alignItems: "center" }}>
          <div style={{ display: "inline-flex", gap: 6, background: "#f1f5f9", padding: "4px", borderRadius: 10 }}>
            <button
              type="button"
              className={`be-duration-btn ${recordsTab === "records" ? "active" : ""}`}
              onClick={() => setRecordsTab("records")}
              style={{ padding: "6px 14px", fontSize: "0.88rem", fontWeight: 700, borderRadius: 8 }}
            >
              Expense Records
            </button>
            <button
              type="button"
              className={`be-duration-btn ${recordsTab === "accounts" ? "active" : ""}`}
              onClick={() => setRecordsTab("accounts")}
              style={{
                padding: "6px 14px",
                fontSize: "0.88rem",
                fontWeight: 700,
                borderRadius: 8,
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              Expense Accounts &amp; Ledgers
              <span
                style={{
                  background: recordsTab === "accounts" ? "rgba(255,255,255,0.25)" : "var(--be-primary, #8b1515)",
                  color: "#fff",
                  borderRadius: 99,
                  padding: "1px 7px",
                  fontSize: "0.72rem",
                  fontWeight: 700,
                }}
              >
                {expenseAccounts.length}
              </span>
            </button>
            <button
              type="button"
              className={`be-duration-btn ${recordsTab === "monthly" ? "active" : ""}`}
              onClick={() => setRecordsTab("monthly")}
              style={{
                padding: "6px 14px",
                fontSize: "0.88rem",
                fontWeight: 700,
                borderRadius: 8,
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              Monthly Fixed Bills
              <span
                style={{
                  background:
                    dueWarningBills.length > 0
                      ? "#dc2626"
                      : recordsTab === "monthly"
                      ? "rgba(255,255,255,0.25)"
                      : "#64748b",
                  color: "#fff",
                  borderRadius: 99,
                  padding: "1px 7px",
                  fontSize: "0.72rem",
                  fontWeight: 700,
                }}
              >
                {dueWarningBills.length > 0 ? `${dueWarningBills.length} Due` : recurringBills.length}
              </span>
            </button>
          </div>

          {recordsTab === "monthly" ? (
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button
                type="button"
                className="be-btn-primary"
                onClick={openCreateRecurringModal}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 14px", fontSize: "0.82rem" }}
              >
                <PlusIcon size={14} /> Add Monthly Bill
              </button>
            </div>
          ) : recordsTab === "records" ? (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                className="be-nav-btn btn-import-open"
                onClick={() => {
                  setShowImportModal(true);
                  setImportPreview(null);
                  setImportErr("");
                }}
                title="Import past expenses from Excel or CSV file"
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <UploadIcon size={14} /> Import Excel
              </button>
              <button
                type="button"
                className="be-nav-btn"
                onClick={downloadSampleTemplate}
                title="Download formatted sample Excel template"
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <FileTextIcon size={14} /> Sample Template
              </button>
              {catFilter === "Salary" ? (
                <>
                  <button
                    type="button"
                    className="be-nav-btn"
                    onClick={() => openExcelLanguageModal("salary", `Staff / Salary Report`, "xlsx")}
                    disabled={!filtered.length}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      background: "#991b1b",
                      color: "#ffffff",
                      borderColor: "#991b1b",
                      fontWeight: 700,
                    }}
                    title="Download comprehensive multi-sheet Staff Excel Report"
                  >
                    <FileTextIcon size={14} /> Export {catFilter} Excel
                  </button>
                  <button
                    type="button"
                    className="be-nav-btn"
                    onClick={() => openExcelLanguageModal("salary", `Staff / Salary PDF Report`, "pdf")}
                    disabled={!filtered.length}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      background: "#1e293b",
                      color: "#ffffff",
                      borderColor: "#1e293b",
                      fontWeight: 700,
                    }}
                    title="Download comprehensive multi-sheet Staff PDF Report"
                  >
                    <FileTextIcon size={14} /> Export {catFilter} PDF
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="be-nav-btn"
                    onClick={() => openExcelLanguageModal("expenses", "Expense & Fund Transfer Report", "xlsx")}
                    disabled={!filtered.length}
                    style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                  >
                    <FileTextIcon size={14} /> Export Excel
                  </button>
                  <button
                    type="button"
                    className="be-nav-btn"
                    onClick={() => openExcelLanguageModal("expenses", "Expense & Fund Transfer PDF Report", "pdf")}
                    disabled={!filtered.length}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      background: "#1e293b",
                      color: "#ffffff",
                      borderColor: "#1e293b",
                      fontWeight: 700,
                    }}
                  >
                    <FileTextIcon size={14} /> Download PDF
                  </button>
                  {expenses.some((x) => x.category === "Salary") && (
                    <>
                      <button
                        type="button"
                        className="be-nav-btn"
                        onClick={() => openExcelLanguageModal("salary", "Staff / Salary Report", "xlsx")}
                        style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                        title="Export multi-sheet Staff breakdown report for all salary payments"
                      >
                        <FileTextIcon size={14} /> Staff Excel
                      </button>
                      <button
                        type="button"
                        className="be-nav-btn"
                        onClick={() => openExcelLanguageModal("salary", "Staff / Salary PDF Report", "pdf")}
                        style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                        title="Download Staff breakdown PDF report"
                      >
                        <FileTextIcon size={14} /> Staff PDF
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          ) : (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                className="be-nav-btn"
                onClick={() => openExcelLanguageModal("accounts_top_sheet", "Expense Accounts Top Sheet", "xlsx")}
                disabled={!expenseAccounts.length}
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <FileTextIcon size={14} /> Export Top Sheet Excel
              </button>
              <button
                type="button"
                className="be-nav-btn"
                onClick={() => openExcelLanguageModal("accounts_top_sheet", "Expense Accounts Top Sheet PDF", "pdf")}
                disabled={!expenseAccounts.length}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  background: "#1e293b",
                  color: "#ffffff",
                  borderColor: "#1e293b",
                  fontWeight: 700,
                }}
              >
                <FileTextIcon size={14} /> Download Top Sheet PDF
              </button>
            </div>
          )}
        </div>

        {recordsTab === "monthly" ? (
          <div style={{ paddingTop: 10 }}>
            <p style={{ fontSize: "0.82rem", color: "#64748b", margin: "0 0 12px" }}>
              Recurring monthly bills (Electricity, Internet, VAT, Rent). Warnings appear automatically before the due day and clear as soon as you pay for the current month.
            </p>
            <div className="be-table-wrap">
              <table className="be-table">
                <thead>
                  <tr>
                    <th>Bill Name</th>
                    <th>Category</th>
                    <th style={{ textAlign: "center" }}>Due Day</th>
                    <th style={{ textAlign: "right" }}>Est. Amount</th>
                    <th style={{ textAlign: "center" }}>This Month Status</th>
                    <th>Last Paid</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {recurringWithStatus.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "center", padding: 28, color: "#64748b" }}>
                        No monthly bills added yet. Click &quot;+ Add Monthly Bill&quot; to set up Electricity, Internet, VAT, etc.
                      </td>
                    </tr>
                  ) : (
                    recurringWithStatus.map((b) => (
                      <tr key={b.id} style={b.isOverdue ? { background: "#fef2f2" } : b.isWarning ? { background: "#fffbeb" } : undefined}>
                        <td>
                          <div style={{ fontWeight: 700, color: "#0f172a" }}>{b.title}</div>
                          {b.paid_to && <div style={{ fontSize: "0.74rem", color: "#64748b" }}>To: {b.paid_to}</div>}
                        </td>
                        <td>
                          <span className="ex-cat-tag">{b.category}</span>
                        </td>
                        <td style={{ textAlign: "center", fontWeight: 700 }}>
                          {b.due_day}th of month
                          <div style={{ fontSize: "0.7rem", color: "#64748b", fontWeight: 500 }}>
                            Remind {b.remind_days}d before
                          </div>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 700 }}>
                          {b.estimated_amount > 0 ? `৳ ${fmt(b.estimated_amount)}` : "—"}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          {b.isPaid ? (
                            <span style={{ display: "inline-block", background: "#dcfce7", color: "#15803d", fontWeight: 800, fontSize: "0.75rem", padding: "3px 9px", borderRadius: 99 }}>
                              Paid ({b.curMonth})
                            </span>
                          ) : b.isOverdue ? (
                            <span style={{ display: "inline-block", background: "#fee2e2", color: "#dc2626", fontWeight: 800, fontSize: "0.75rem", padding: "3px 9px", borderRadius: 99 }}>
                              Overdue ({Math.abs(b.daysLeft)}d late)
                            </span>
                          ) : b.isWarning ? (
                            <span style={{ display: "inline-block", background: "#fef3c7", color: "#b45309", fontWeight: 800, fontSize: "0.75rem", padding: "3px 9px", borderRadius: 99 }}>
                              {b.daysLeft === 0 ? "Due Today!" : `Due in ${b.daysLeft} days`}
                            </span>
                          ) : (
                            <span style={{ display: "inline-block", background: "#f1f5f9", color: "#475569", fontWeight: 700, fontSize: "0.75rem", padding: "3px 9px", borderRadius: 99 }}>
                              Upcoming ({b.daysLeft}d)
                            </span>
                          )}
                        </td>
                        <td style={{ fontSize: "0.78rem", color: "#475569" }}>
                          {b.last_paid_date ? (
                            <>
                              <div>{b.last_paid_date}</div>
                              {b.last_paid_amount ? <div style={{ fontWeight: 700 }}>৳ {fmt(b.last_paid_amount)}</div> : null}
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                          <div style={{ display: "inline-flex", gap: 6 }}>
                            {!b.isPaid && (
                              <button
                                type="button"
                                onClick={() => openPayRecurringModal(b)}
                                style={{
                                  padding: "4px 10px",
                                  borderRadius: 6,
                                  border: "none",
                                  background: "#059669",
                                  color: "#fff",
                                  fontSize: "0.75rem",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                Pay Now
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditRecurringModal(b)}
                              className="be-nav-btn"
                              style={{ padding: "4px 8px", fontSize: "0.74rem" }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRecurring(b)}
                              style={{
                                padding: "4px 8px",
                                borderRadius: 6,
                                border: "1px solid #fecaca",
                                background: "#fef2f2",
                                color: "#dc2626",
                                fontSize: "0.74rem",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : recordsTab === "records" ? (
          <>
            <div className="ex-period-bar">
          <div className="be-duration-group">
            {MODES.map((m) => (
              <button key={m.key} type="button"
                className={`be-duration-btn ${mode === m.key ? "active" : ""}`}
                onClick={() => {
                  setMode(m.key);
                  if (m.key === "week") {
                    setRef(weekStart(ref || today()));
                  }
                }}>
                {m.label}
              </button>
            ))}
          </div>

          {mode !== "all" && (
            <div className="ex-nav-group">
              <button type="button" className="ex-arrow" onClick={() => setRef(shiftRef(mode, ref, -1))} aria-label="Previous">
                <ChevronLeftIcon size={12} />
              </button>
              <span className="ex-range-label">{range.label}</span>
              <button type="button" className="ex-arrow" onClick={() => setRef(shiftRef(mode, ref, 1))} aria-label="Next">
                <ChevronRightIcon size={12} />
              </button>
              <button
                type="button"
                className="be-nav-btn"
                onClick={() => {
                  if (mode === "week") {
                    setRef(weekStart(today()));
                  } else {
                    setRef(today());
                  }
                }}
                title={mode === "week" ? "Current Week (Saturday to Friday)" : undefined}
              >
                {mode === "day" ? "Today" : mode === "week" ? "This Week" : mode === "month" ? "This Month" : "This Year"}
              </button>
              <input
                type="date"
                className="be-input"
                style={{ width: 150 }}
                value={ref}
                onChange={(e) => {
                  if (!e.target.value) return;
                  if (mode === "week") {
                    setRef(weekStart(e.target.value));
                  } else {
                    setRef(e.target.value);
                  }
                }}
                aria-label="Jump to date"
              />
            </div>
          )}
        </div>

        <div className="ex-filters">
          <input className="be-input" placeholder="Search title, paid to, method, note..." value={search}
            onChange={(e) => setSearch(e.target.value)} />
          <select className="be-input" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="all">All Categories</option>
            {allCategories.map((c) => <option key={c}>{c}</option>)}
          </select>
          {(catFilter === "Salary" || catFilter === "Overtime") && (
            <>
              <button
                type="button"
                className="be-nav-btn"
                onClick={() => openExcelLanguageModal("salary", `${catFilter} Report`, "xlsx")}
                disabled={!filtered.length}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  background: "#991b1b",
                  color: "#ffffff",
                  borderColor: "#991b1b",
                  fontWeight: 700,
                  fontSize: "0.82rem",
                }}
                title={`Download ${catFilter} Breakdown Excel file`}
              >
                <FileTextIcon size={14} /> Download {catFilter} Excel
              </button>
              <button
                type="button"
                className="be-nav-btn"
                onClick={() => openExcelLanguageModal("salary", `${catFilter} PDF Report`, "pdf")}
                disabled={!filtered.length}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  background: "#1e293b",
                  color: "#ffffff",
                  borderColor: "#1e293b",
                  fontWeight: 700,
                  fontSize: "0.82rem",
                }}
                title={`Download ${catFilter} Breakdown PDF file`}
              >
                <FileTextIcon size={14} /> Download {catFilter} PDF
              </button>
            </>
          )}
        </div>

        {(catFilter === "Salary" || catFilter === "Overtime") && (
          <div
            className="ex-sync-box"
            style={{
              background: "#fef2f2",
              borderColor: "#fecaca",
              color: "#991b1b",
              margin: "6px 0 14px",
              padding: "10px 14px",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
              <FileTextIcon size={16} /> {catFilter} Filter Active ({filtered.length} entries • Total: ৳ {fmt(total)}): Excel export includes (1) Date-wise total, (2) Month-wise total, (3) Employee summary, and (4) Payment methods.
            </span>
            <div style={{ display: "inline-flex", gap: 6 }}>
              <button
                type="button"
                className="be-btn be-btn-primary"
                style={{ padding: "5px 14px", fontSize: "0.78rem", borderRadius: 7 }}
                onClick={() => openExcelLanguageModal("salary", `${catFilter} Report`, "xlsx")}
              >
                Export {catFilter} Excel
              </button>
              <button
                type="button"
                className="be-nav-btn"
                style={{ padding: "5px 14px", fontSize: "0.78rem", borderRadius: 7, background: "#1e293b", color: "#fff", borderColor: "#1e293b" }}
                onClick={() => openExcelLanguageModal("salary", `${catFilter} PDF Report`, "pdf")}
              >
                Export {catFilter} PDF
              </button>
            </div>
          </div>
        )}

        {/* Interactive Pie Chart & Previous Period Comparison */}
        {analysisBreakdown.items.length > 0 && (
          <div className="ex-analysis-card">
            <div className="ex-analysis-header">
              <div className="ex-analysis-title-group">
                <span className="ex-analysis-title">
                  <BarChartIcon size={18} style={{ color: "#2563eb" }} />
                  Expense Distribution &amp; Period Comparison
                </span>
                <span className="ex-analysis-subtitle">
                  Visual breakdown of {range.label}
                  {prevPeriodData ? ` compared to ${prevPeriodData.range.label}` : ""}
                </span>
              </div>
              <div className="ex-analysis-view-toggle">
                <button
                  type="button"
                  className={`ex-analysis-toggle-btn ${analysisTab === "pie" ? "active" : ""}`}
                  onClick={() => setAnalysisTab("pie")}
                >
                  Pie / Donut Chart
                </button>
                <button
                  type="button"
                  className={`ex-analysis-toggle-btn ${analysisTab === "compare" ? "active" : ""}`}
                  onClick={() => setAnalysisTab("compare")}
                >
                  Period Comparison ({mode === "week" ? "vs Prev Week" : mode === "month" ? "vs Prev Month" : mode === "year" ? "vs Prev Year" : "vs Prev"})
                </button>
              </div>
            </div>

            {/* Comparison Metric Highlights */}
            {prevPeriodData && (
              <div className="ex-comp-metrics-row">
                <div className="ex-comp-metric-box">
                  <span className="ex-comp-metric-label">Current: {range.label}</span>
                  <span className="ex-comp-metric-val">৳ {fmt(total)}</span>
                  <span className="ex-comp-metric-sub neutral">
                    {analysisBreakdown.items.length} Active Categories
                  </span>
                </div>
                <div className="ex-comp-metric-box">
                  <span className="ex-comp-metric-label">Previous: {prevPeriodData.range.label}</span>
                  <span className="ex-comp-metric-val">৳ {fmt(prevPeriodData.total)}</span>
                  <span className="ex-comp-metric-sub neutral">
                    {prevPeriodData.count} Recorded Entries
                  </span>
                </div>
                <div className="ex-comp-metric-box">
                  <span className="ex-comp-metric-label">Expense Difference</span>
                  <span
                    className="ex-comp-metric-val"
                    style={{
                      color: total > prevPeriodData.total ? "#dc2626" : total < prevPeriodData.total ? "#16a34a" : "#0f172a",
                    }}
                  >
                    {total >= prevPeriodData.total ? "+" : "-"}৳ {fmt(Math.abs(total - prevPeriodData.total))}
                  </span>
                  <span
                    className={`ex-comp-metric-sub ${
                      total > prevPeriodData.total ? "increase" : total < prevPeriodData.total ? "decrease" : "neutral"
                    }`}
                  >
                    {total > prevPeriodData.total ? (
                      <>▲ Increased by {prevPeriodData.total > 0 ? Math.abs(((total - prevPeriodData.total) / prevPeriodData.total) * 100).toFixed(1) : "100"}% vs previous {mode}</>
                    ) : total < prevPeriodData.total ? (
                      <>▼ Reduced by {prevPeriodData.total > 0 ? Math.abs(((total - prevPeriodData.total) / prevPeriodData.total) * 100).toFixed(1) : "100"}% (Savings!)</>
                    ) : (
                      <>Equal to previous {mode}</>
                    )}
                  </span>
                </div>
              </div>
            )}

            {/* View 1: Interactive Pie / Donut Chart */}
            {analysisTab === "pie" && (
              <div className="ex-donut-grid">
                <div className="ex-donut-wrap">
                  <svg className="ex-donut-svg" viewBox="0 0 210 210">
                    {(() => {
                      const items = analysisBreakdown.items;
                      const tot = analysisBreakdown.total;
                      if (!items.length || tot <= 0) return null;
                      if (items.length === 1 || items[0].amount >= tot - 0.01) {
                        return (
                          <circle
                            cx={105}
                            cy={105}
                            r={73}
                            fill="none"
                            stroke={items[0].color}
                            strokeWidth={34}
                            className="ex-donut-slice"
                            onMouseEnter={() => setHoveredCat(items[0].category)}
                            onMouseLeave={() => setHoveredCat(null)}
                          />
                        );
                      }

                      let cumAngle = 0;
                      return items.map((item, idx) => {
                        const sliceAngle = (item.amount / tot) * 360;
                        const startAngle = cumAngle;
                        const endAngle = cumAngle + sliceAngle;
                        cumAngle += sliceAngle;

                        const r = 90;
                        const ir = 56;
                        const cx = 105;
                        const cy = 105;

                        const sRad = (startAngle - 90) * (Math.PI / 180);
                        const eRad = (endAngle - 90) * (Math.PI / 180);

                        const x1 = cx + r * Math.cos(sRad);
                        const y1 = cy + r * Math.sin(sRad);
                        const x2 = cx + r * Math.cos(eRad);
                        const y2 = cy + r * Math.sin(eRad);
                        const x3 = cx + ir * Math.cos(eRad);
                        const y3 = cy + ir * Math.sin(eRad);
                        const x4 = cx + ir * Math.cos(sRad);
                        const y4 = cy + ir * Math.sin(sRad);

                        const largeArc = sliceAngle > 180 ? 1 : 0;
                        const d = `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} L ${x3} ${y3} A ${ir} ${ir} 0 ${largeArc} 0 ${x4} ${y4} Z`;
                        const isHovered = hoveredCat === item.category;

                        return (
                          <path
                            key={item.category || idx}
                            d={d}
                            fill={item.color}
                            stroke="#ffffff"
                            strokeWidth={isHovered ? 2.5 : 1.5}
                            className="ex-donut-slice"
                            style={{
                              transform: isHovered ? "scale(1.03)" : "scale(1)",
                              transformOrigin: "105px 105px",
                            }}
                            onMouseEnter={() => setHoveredCat(item.category)}
                            onMouseLeave={() => setHoveredCat(null)}
                            onClick={() => setCatFilter(catFilter === item.category ? "all" : item.category)}
                          />
                        );
                      });
                    })()}
                  </svg>

                  <div className="ex-donut-center-info">
                    {hoveredCat ? (
                      (() => {
                        const item = analysisBreakdown.items.find((x) => x.category === hoveredCat);
                        if (!item) return null;
                        return (
                          <>
                            <div className="ex-donut-center-val" style={{ color: item.color }}>
                              ৳ {fmt(item.amount)}
                            </div>
                            <div className="ex-donut-center-label" style={{ color: "#0f172a" }}>
                              {item.category}
                            </div>
                            <div style={{ fontSize: "0.68rem", color: "#64748b", fontWeight: 700, marginTop: 2 }}>
                              {item.percent.toFixed(1)}% of total
                            </div>
                          </>
                        );
                      })()
                    ) : (
                      <>
                        <div className="ex-donut-center-val">
                          ৳ {fmt(total)}
                        </div>
                        <div className="ex-donut-center-label">
                          Total Expense
                        </div>
                        {prevPeriodData && (
                          <div
                            style={{
                              fontSize: "0.66rem",
                              fontWeight: 800,
                              marginTop: 2,
                              color: total > prevPeriodData.total ? "#dc2626" : total < prevPeriodData.total ? "#16a34a" : "#64748b",
                            }}
                          >
                            {total > prevPeriodData.total ? "▲ +" : total < prevPeriodData.total ? "▼ -" : ""}
                            {prevPeriodData.total > 0
                              ? Math.abs(((total - prevPeriodData.total) / prevPeriodData.total) * 100).toFixed(1)
                              : "0"}%
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="ex-legend-list">
                  {analysisBreakdown.items.map((item) => (
                    <div
                      key={item.category}
                      className={`ex-legend-item ${hoveredCat === item.category ? "highlighted" : ""} ${catFilter === item.category ? "highlighted" : ""}`}
                      onMouseEnter={() => setHoveredCat(item.category)}
                      onMouseLeave={() => setHoveredCat(null)}
                      onClick={() => setCatFilter(catFilter === item.category ? "all" : item.category)}
                      title={`Filter table by ${item.category}`}
                    >
                      <div className="ex-legend-left">
                        <span className="ex-legend-dot" style={{ background: item.color }} />
                        <span className="ex-legend-name">{item.category}</span>
                      </div>
                      <div className="ex-legend-right">
                        <span className="ex-legend-amt">৳ {fmt(item.amount)}</span>
                        <span className="ex-legend-pct">{item.percent.toFixed(1)}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* View 2: Detailed Category Comparison Table vs Previous Period */}
            {analysisTab === "compare" && (
              <div className="ex-comp-table-wrap">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
                  <div style={{ fontSize: "0.88rem", fontWeight: 700, color: "#1e3a8a" }}>
                    Detailed Category Comparison ({range.label} vs {prevPeriodData?.range?.label || "Previous Period"})
                  </div>
                  <div style={{ display: "inline-flex", gap: 6 }}>
                    <button
                      type="button"
                      className="be-nav-btn"
                      onClick={() => openExcelLanguageModal("comparison", "Expense Period Comparison Report", "xlsx")}
                      disabled={comparisonData.length === 0}
                      style={{
                        fontSize: "0.78rem",
                        padding: "5px 12px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        background: "#2563eb",
                        color: "#ffffff",
                        borderColor: "#2563eb",
                        fontWeight: 700,
                      }}
                    >
                      <FileTextIcon size={13} /> Export Comparison Excel
                    </button>
                    <button
                      type="button"
                      className="be-nav-btn"
                      onClick={() => openExcelLanguageModal("comparison", "Expense Period Comparison PDF", "pdf")}
                      disabled={comparisonData.length === 0}
                      style={{
                        fontSize: "0.78rem",
                        padding: "5px 12px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        background: "#1e293b",
                        color: "#ffffff",
                        borderColor: "#1e293b",
                        fontWeight: 700,
                      }}
                    >
                      <FileTextIcon size={13} /> Export Comparison PDF
                    </button>
                  </div>
                </div>

                <table className="ex-comp-table">
                  <thead>
                    <tr>
                      <th>Expense Category</th>
                      <th style={{ textAlign: "right" }}>Previous ({prevPeriodData?.range?.label || "Prev"})</th>
                      <th style={{ textAlign: "right" }}>Current ({range.label})</th>
                      <th style={{ textAlign: "right" }}>Difference (৳)</th>
                      <th style={{ textAlign: "right" }}>Change (%)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparisonData.length === 0 && (
                      <tr>
                        <td colSpan={5} style={{ textAlign: "center", padding: 18, color: "#64748b" }}>
                          No comparative data available for this range.
                        </td>
                      </tr>
                    )}
                    {comparisonData.map((row) => (
                      <tr key={row.category}>
                        <td style={{ fontWeight: 700 }}>
                          <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: row.color, marginRight: 8 }} />
                          {row.category}
                        </td>
                        <td style={{ textAlign: "right", color: "#64748b" }}>
                          ৳ {fmt(row.previous)}
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 700 }}>
                          ৳ {fmt(row.current)}
                        </td>
                        <td
                          style={{
                            textAlign: "right",
                            fontWeight: 700,
                            color: row.diff > 0 ? "#dc2626" : row.diff < 0 ? "#16a34a" : "#64748b",
                          }}
                        >
                          {row.diff > 0 ? `+৳ ${fmt(row.diff)}` : row.diff < 0 ? `-৳ ${fmt(Math.abs(row.diff))}` : "৳ 0"}
                        </td>
                        <td
                          style={{
                            textAlign: "right",
                            fontWeight: 800,
                            color: row.diff > 0 ? "#dc2626" : row.diff < 0 ? "#16a34a" : "#64748b",
                          }}
                        >
                          {row.diff > 0 ? `▲ +${row.pct.toFixed(1)}%` : row.diff < 0 ? `▼ ${row.pct.toFixed(1)}%` : "0.0%"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {comparisonData.length > 0 && (
                    <tfoot style={{ background: "#f8fafc", borderTop: "2px solid #cbd5e1" }}>
                      <tr>
                        <td style={{ fontWeight: 800, color: "#0f172a" }}>TOTAL</td>
                        <td style={{ textAlign: "right", fontWeight: 800, color: "#475569" }}>
                          ৳ {fmt(prevPeriodData?.total || 0)}
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 800, color: "#0f172a" }}>
                          ৳ {fmt(total)}
                        </td>
                        <td
                          style={{
                            textAlign: "right",
                            fontWeight: 800,
                            color: total > (prevPeriodData?.total || 0) ? "#dc2626" : total < (prevPeriodData?.total || 0) ? "#16a34a" : "#64748b",
                          }}
                        >
                          {total > (prevPeriodData?.total || 0)
                            ? `+৳ ${fmt(total - (prevPeriodData?.total || 0))}`
                            : total < (prevPeriodData?.total || 0)
                            ? `-৳ ${fmt((prevPeriodData?.total || 0) - total)}`
                            : "৳ 0"}
                        </td>
                        <td
                          style={{
                            textAlign: "right",
                            fontWeight: 900,
                            color: total > (prevPeriodData?.total || 0) ? "#dc2626" : total < (prevPeriodData?.total || 0) ? "#16a34a" : "#64748b",
                          }}
                        >
                          {(() => {
                            const pTotal = prevPeriodData?.total || 0;
                            const diff = total - pTotal;
                            const pct = pTotal > 0 ? ((diff / pTotal) * 100) : (total > 0 ? 100 : 0);
                            return diff > 0 ? `▲ +${pct.toFixed(1)}%` : diff < 0 ? `▼ ${pct.toFixed(1)}%` : "0.0%";
                          })()}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </div>
        )}

        <div className="be-ledger-table-wrap be-expense-desktop-table" ref={expenseDesktopWrapRef}>
          <table className="be-ledger-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Title</th>
                <th>Category</th>
                <th>Paid To</th>
                <th>Method / Bank</th>
                <th style={{ textAlign: "right" }}>Amount</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="ex-empty">No expenses found for this period.</td></tr>
              )}
              {visibleByDay.map(([day, list]) => (
                <DayGroup
                  key={day}
                  day={day}
                  list={list}
                  onSelect={(x) => {
                    setSelectedExpenseForModal(x);
                    setIsEditingModal(false);
                    setEditModalData(null);
                    setModalErr("");
                  }}
                  showHeader={mode !== "day"}
                />
              ))}
              {filtered.length > mobileVisibleCount && (
                <tr ref={expenseDesktopSentinelRef}>
                  <td colSpan={7} style={{ textAlign: "center", padding: "12px", color: "#64748b", fontSize: "0.78rem", fontWeight: 600 }}>
                    Showing {Math.min(mobileVisibleCount, filtered.length)} of {filtered.length} entries — scroll down to load more{" "}
                    <button
                      type="button"
                      onClick={() => setMobileVisibleCount(filtered.length)}
                      style={{ marginLeft: 8, background: "transparent", border: "none", color: "#2563eb", fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
                    >
                      (Load All)
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
            {filtered.length > 0 && (
              <tfoot className="ex-tfoot">
                <tr className="ex-tfoot-expense">
                  <td colSpan={5} style={{ color: "#0f172a" }}>
                    <strong>ACTUAL BUSINESS EXPENSES ({actualExpenses.length} entries)</strong>
                  </td>
                  <td style={{ textAlign: "right", color: "#0f172a", fontWeight: 800 }}>৳ {fmt(totalActualExpense)}</td>
                  <td></td>
                </tr>
                {totalDeposits > 0 && (
                  <tr className="ex-tfoot-deposit">
                    <td colSpan={5} style={{ color: "#166534" }}>
                      <strong style={{ color: "#166534" }}>BANK DEPOSITS / FUND TRANSFERS ({depositTransfers.length} entries)</strong>
                      <span style={{ fontSize: "0.75rem", marginLeft: 8, color: "#15803d", fontWeight: 500 }}>(Excluded from expense to prevent double counting)</span>
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 800, color: "#15803d" }}>৳ {fmt(totalDeposits)}</td>
                    <td></td>
                  </tr>
                )}
              </tfoot>
            )}
          </table>
        </div>

        {/* Mobile Phone Card View for Expenses (<= 768px, matches Sales card view) */}
        <div className="be-mobile-invoices-list">
          {filtered.length === 0 ? (
            <div className="be-mobile-inv-empty">
              No expenses found for this period.
            </div>
          ) : (
            <>
              {filtered.slice(0, mobileVisibleCount).map((ex, idx) => {
                const catLower = String(ex.category || "").toLowerCase();
                const isDeposit = catLower.includes("deposit") || catLower.includes("transfer");
                const bankInfo = [ex.payment_method, ex.from_bank && ex.to_bank ? `${ex.from_bank} → ${ex.to_bank}` : ex.from_bank || ex.to_bank]
                  .filter(Boolean)
                  .join(" • ");

                return (
                  <div
                    key={`mex-${ex.id}`}
                    className="be-mobile-inv-card"
                    onClick={() => {
                      setSelectedExpenseForModal(ex);
                      setIsEditingModal(false);
                      setEditModalData(null);
                      setModalErr("");
                    }}
                  >
                    <div className="be-mobile-inv-top">
                      <div className="be-mobile-inv-id">
                        <span className="be-mobile-inv-sl">#{idx + 1}</span>
                        <span
                          className="be-mobile-inv-opening"
                          style={
                            isDeposit
                              ? { background: "#dcfce7", color: "#15803d", borderColor: "#bbf7d0" }
                              : { background: "#f1f5f9", color: "#334155", borderColor: "#cbd5e1" }
                          }
                        >
                          {ex.category || "Expense"}
                        </span>
                      </div>
                      <span className="be-mobile-inv-date">{ex.expense_date || "—"}</span>
                    </div>

                    <div className="be-mobile-inv-customer">
                      <div className="be-mobile-inv-cname">{ex.title || "—"}</div>
                      <div className="be-mobile-inv-cmeta">
                        {ex.paid_to && <span>To: <strong>{ex.paid_to}</strong></span>}
                        {bankInfo && <span>{bankInfo}</span>}
                      </div>
                      {ex.note && (
                        <div className="be-mobile-inv-note" style={{ marginTop: 4 }}>
                          &quot;{ex.note}&quot;
                        </div>
                      )}
                    </div>

                    <div className="be-mobile-inv-footer" style={{ marginTop: 6 }}>
                      <strong style={{ fontSize: "0.95rem", color: isDeposit ? "#15803d" : "#0f172a" }}>
                        ৳ {fmt(ex.amount)}
                      </strong>
                      <span className="be-mobile-inv-tap">Tap for Details / Edit →</span>
                    </div>
                  </div>
                );
              })}

              {filtered.length > mobileVisibleCount && (
                <div className="be-mobile-load-more-row" ref={expenseMobileSentinelRef}>
                  <button
                    type="button"
                    className="be-mobile-load-more-btn"
                    onClick={() => setMobileVisibleCount((c) => c + 24)}
                  >
                    Show 24 More ({filtered.length - mobileVisibleCount} left)
                  </button>
                  <button
                    type="button"
                    className="be-mobile-load-all-btn"
                    onClick={() => setMobileVisibleCount(filtered.length)}
                  >
                    Show All
                  </button>
                </div>
              )}

              {/* Sticky Bottom Summary Bar (Reflects Active Period, Category & Search Filters) */}
              <div className="be-mobile-inv-summary be-mobile-inv-summary-sticky">
                <div className="be-mobile-inv-summary-top">
                  <span>
                    {mode === "all" && catFilter === "all" && !search.trim()
                      ? "Overall Summary"
                      : `Filtered: ${[
                          mode !== "all" ? range.label : null,
                          catFilter !== "all" ? catFilter : null,
                          search.trim() ? `"${search.trim()}"` : null,
                        ]
                          .filter(Boolean)
                          .join(" • ")}`}
                  </span>
                  <span className="be-mobile-inv-count">
                    Showing {Math.min(mobileVisibleCount, filtered.length)} of {filtered.length}
                  </span>
                </div>
                <div
                  className="be-mobile-inv-summary-grid"
                  style={
                    actualExpenses.length > 0 && totalDeposits > 0
                      ? undefined
                      : { gridTemplateColumns: "1fr" }
                  }
                >
                  {(actualExpenses.length > 0 || totalDeposits === 0) && (
                    <div>
                      <small>
                        {catFilter !== "all" ? `${catFilter} (${actualExpenses.length})` : `Actual Expenses (${actualExpenses.length})`}
                      </small>
                      <strong>৳ {fmt(totalActualExpense)}</strong>
                    </div>
                  )}
                  {totalDeposits > 0 && (
                    <div>
                      <small>Bank Deposits ({depositTransfers.length})</small>
                      <strong style={{ color: "#15803d" }}>৳ {fmt(totalDeposits)}</strong>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
        </>
        ) : (
          <div style={{ marginTop: 14 }}>
            {/* KPI Summary Cards */}
            <div className="ex-acc-kpi-grid">
              <div className="ex-acc-kpi-card">
                <span className="ex-acc-kpi-title">Total Accounts</span>
                <span className="ex-acc-kpi-val">{expenseAccounts.length}</span>
                <span className="ex-acc-kpi-sub">Tracked recurring, rent, donation &amp; expense heads</span>
              </div>
              <div className="ex-acc-kpi-card">
                <span className="ex-acc-kpi-title">Total Disbursed</span>
                <span className="ex-acc-kpi-val" style={{ color: "var(--be-primary, #8b1515)" }}>
                  ৳ {fmt(expenseAccounts.reduce((sum, a) => sum + Number(a.total_paid || 0), 0))}
                </span>
                <span className="ex-acc-kpi-sub">Total expenditure disbursed across accounts</span>
              </div>
              <div className="ex-acc-kpi-card">
                <span className="ex-acc-kpi-title">Total Transactions</span>
                <span className="ex-acc-kpi-val" style={{ color: "#0284c7" }}>
                  {expenseAccounts.reduce((sum, a) => sum + Number(a.total_entries || 0), 0)} records
                </span>
                <span className="ex-acc-kpi-sub">Total synced expense transactions</span>
              </div>
            </div>

            {/* Search & Filter Bar */}
            <div style={{ display: "flex", gap: 12, marginBottom: 14, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ flex: 1, minWidth: 260 }}>
                <input
                  type="text"
                  className="be-input"
                  placeholder="Search by recipient name, phone no, or Account ID (ACC-...)..."
                  value={accountSearch}
                  onChange={(e) => setAccountSearch(e.target.value)}
                />
              </div>
              <span style={{ fontSize: "0.82rem", color: "#64748b" }}>
                Showing <strong>{filteredAccountsList.length}</strong> of <strong>{expenseAccounts.length}</strong> accounts
              </span>
            </div>

            {/* Accounts Top Sheet Table */}
            <div className="be-ledger-table-wrap be-expense-desktop-table">
              <table className="be-ledger-table">
                <thead>
                  <tr>
                    <th style={{ width: 45, textAlign: "center" }}>SL</th>
                    <th>Account / Recipient Name</th>
                    <th style={{ width: 140 }}>Account ID</th>
                    <th style={{ width: 140 }}>Phone No.</th>
                    <th style={{ width: 150 }}>Expense Head</th>
                    <th style={{ width: 90, textAlign: "center" }}>Entries</th>
                    <th style={{ width: 140, textAlign: "right" }}>Total Paid (৳)</th>
                    <th style={{ width: 130 }}>Last Activity</th>
                    <th style={{ width: 170, textAlign: "center" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAccountsList.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="ex-empty" style={{ textAlign: "center", padding: "36px 16px", color: "#64748b" }}>
                        {expenseAccounts.length === 0 ? (
                          <div>
                            <div style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 6, color: "#1e293b" }}>
                              No Expense Accounts Found
                            </div>
                            <div style={{ fontSize: "0.85rem", color: "#64748b" }}>
                              Check <strong>Save &amp; Sync as Ledger Account</strong> when saving an expense entry to automatically generate accounts and ledgers.
                            </div>
                          </div>
                        ) : (
                          <div>No accounts found matching your search.</div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredAccountsList.map((acc, idx) => (
                      <tr key={acc.account_id || acc.id} className="ex-row-clickable" onClick={() => setSelectedAccountForLedger(acc)}>
                        <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b" }}>{idx + 1}</td>
                        <td>
                          <div style={{ fontWeight: 700, color: "#0f172a" }}>{acc.name}</div>
                        </td>
                        <td>
                          <span className="ex-acc-badge">{acc.account_id}</span>
                        </td>
                        <td>
                          {acc.phone ? (
                            <span style={{ fontFamily: "monospace", fontSize: "0.84rem" }}>{acc.phone}</span>
                          ) : (
                            <span style={{ color: "#94a3b8", fontSize: "0.8rem" }}>—</span>
                          )}
                        </td>
                        <td>
                          <span className="ex-cat-tag">
                            {acc.category || "General"}
                          </span>
                        </td>
                        <td style={{ textAlign: "center", fontWeight: 600 }}>{acc.total_entries || 0}</td>
                        <td style={{ textAlign: "right", fontWeight: 800, color: "var(--be-primary, #8b1515)", fontSize: "0.92rem" }}>
                          ৳ {fmt(acc.total_paid || 0)}
                        </td>
                        <td style={{ fontSize: "0.82rem", color: "#64748b" }}>
                          {acc.last_activity || "—"}
                        </td>
                        <td style={{ textAlign: "center", whiteSpace: "nowrap" }} onClick={(e) => e.stopPropagation()}>
                          <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                            <button
                              type="button"
                              className="be-btn be-btn-primary"
                              style={{ padding: "5px 12px", fontSize: "0.78rem", fontWeight: 700, borderRadius: 6, border: "none", cursor: "pointer" }}
                              onClick={() => setSelectedAccountForLedger(acc)}
                            >
                              View Ledger
                            </button>
                            <button
                              type="button"
                              className="be-btn"
                              style={{
                                padding: "5px 10px",
                                fontSize: "0.78rem",
                                fontWeight: 600,
                                borderRadius: 6,
                                background: "#fee2e2",
                                color: "#b91c1c",
                                border: "1px solid #fecaca",
                                cursor: "pointer"
                              }}
                              onClick={() => handleDeleteAccount(acc)}
                              title="Delete this account"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {filteredAccountsList.length > 0 && (
                  <tfoot className="ex-tfoot">
                    <tr className="ex-tfoot-expense">
                      <td colSpan={5} style={{ color: "#0f172a", fontWeight: 800 }}>
                        TOTAL ({filteredAccountsList.length} accounts)
                      </td>
                      <td style={{ textAlign: "center", fontWeight: 800, color: "#0f172a" }}>
                        {filteredAccountsList.reduce((s, a) => s + Number(a.total_entries || 0), 0)}
                      </td>
                      <td style={{ textAlign: "right", color: "var(--be-primary, #8b1515)", fontWeight: 800, fontSize: "0.95rem" }}>
                        ৳ {fmt(filteredAccountsList.reduce((s, a) => s + Number(a.total_paid || 0), 0))}
                      </td>
                      <td colSpan={2}></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Account Ledger Statement Modal */}
      {selectedAccountForLedger && (
        <div className="be-modal-backdrop" onClick={() => setSelectedAccountForLedger(null)} style={{
          position: "fixed",
          inset: 0,
          background: "rgba(15, 23, 42, 0.55)",
          backdropFilter: "blur(2px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 9999,
          padding: 16
        }}>
          <div
            className="be-modal-content"
            style={{
              maxWidth: 900,
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              borderRadius: 14,
              background: "#ffffff",
              boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)",
              padding: 24
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1px solid #e2e8f0", paddingBottom: 14 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <h3 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 800, color: "var(--be-primary, #8b1515)" }}>
                    {selectedAccountForLedger.name}
                  </h3>
                  <span className="ex-acc-badge">{selectedAccountForLedger.account_id}</span>
                </div>
                <div style={{ display: "flex", gap: 16, marginTop: 6, fontSize: "0.82rem", color: "#64748b", flexWrap: "wrap" }}>
                  {selectedAccountForLedger.phone && <span>Phone: {selectedAccountForLedger.phone}</span>}
                  <span>Head: {selectedAccountForLedger.category || "General"}</span>
                  <span>Account Created: {selectedAccountForLedger.created_at ? new Date(selectedAccountForLedger.created_at).toLocaleDateString() : "—"}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAccountForLedger(null)}
                style={{ background: "transparent", border: "none", cursor: "pointer", padding: 4, color: "#64748b" }}
              >
                <XIcon size={20} />
              </button>
            </div>

            {/* Account KPI Banner */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 12,
              margin: "16px 0",
              padding: "12px 16px",
              background: "#f8fafc",
              borderRadius: 10,
              border: "1px solid #e2e8f0"
            }}>
              <div>
                <div style={{ fontSize: "0.74rem", color: "#64748b", textTransform: "uppercase", fontWeight: 700 }}>Total Disbursed</div>
                <div style={{ fontSize: "1.3rem", fontWeight: 800, color: "var(--be-primary, #8b1515)", marginTop: 2 }}>
                  ৳ {fmt(accountLedgerExpenses.reduce((s, x) => s + Number(x.amount || 0), 0))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: "0.74rem", color: "#64748b", textTransform: "uppercase", fontWeight: 700 }}>Total Transactions</div>
                <div style={{ fontSize: "1.3rem", fontWeight: 800, color: "#0f172a", marginTop: 2 }}>
                  {accountLedgerExpenses.length} entries
                </div>
              </div>
              <div>
                <div style={{ fontSize: "0.74rem", color: "#64748b", textTransform: "uppercase", fontWeight: 700 }}>Last Activity</div>
                <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "#334155", marginTop: 4 }}>
                  {accountLedgerExpenses[0]?.expense_date || "—"}
                </div>
              </div>
            </div>

            {/* Ledger Table */}
            <div className="be-ledger-table-wrap" style={{ maxHeight: 380, overflowY: "auto" }}>
              <table className="be-ledger-table">
                <thead>
                  <tr>
                    <th style={{ width: 45, textAlign: "center" }}>SL</th>
                    <th style={{ width: 110 }}>Date</th>
                    <th>Expense Title / Purpose</th>
                    <th style={{ width: 130 }}>Category</th>
                    <th style={{ width: 110 }}>Method</th>
                    <th style={{ width: 120, textAlign: "right" }}>Amount (৳)</th>
                    <th>Note</th>
                    <th style={{ width: 130, textAlign: "center" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {accountLedgerExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="ex-empty" style={{ textAlign: "center", padding: 24, color: "#94a3b8" }}>
                        No transaction records found for this account.
                      </td>
                    </tr>
                  ) : (
                    accountLedgerExpenses.map((x, idx) => (
                      <tr key={x.id}>
                        <td style={{ textAlign: "center", color: "#64748b", fontSize: "0.82rem", fontWeight: 600 }}>{idx + 1}</td>
                        <td style={{ fontWeight: 600, fontSize: "0.84rem" }}>{x.expense_date}</td>
                        <td>
                          <div style={{ fontWeight: 600, color: "#0f172a" }}>{x.title}</div>
                        </td>
                        <td>
                          <span className="ex-cat-tag">{x.category}</span>
                        </td>
                        <td>
                          <span className={`ex-method-pill ${(x.payment_method || "").toLowerCase()}`}>
                            {x.payment_method}
                          </span>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 800, color: "var(--be-primary, #8b1515)" }}>
                          ৳ {fmt(x.amount)}
                        </td>
                        <td style={{ fontSize: "0.8rem", color: "#64748b" }}>{x.note || "—"}</td>
                        <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                          <div style={{ display: "inline-flex", gap: 6 }}>
                            <button
                              type="button"
                              className="be-btn be-btn-outline"
                              style={{ padding: "3px 9px", fontSize: "0.75rem", borderRadius: 6, cursor: "pointer", fontWeight: 600 }}
                              onClick={() => {
                                startEditingModal(x);
                              }}
                              title="Edit this expense entry"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="be-btn"
                              style={{ padding: "3px 9px", fontSize: "0.75rem", borderRadius: 6, cursor: "pointer", background: "#fee2e2", color: "#b91c1c", border: "1px solid #fecaca", fontWeight: 600 }}
                              onClick={() => handleDeleteExpense(x)}
                              title="Delete this expense entry"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {accountLedgerExpenses.length > 0 && (
                  <tfoot className="ex-tfoot">
                    <tr className="ex-tfoot-expense">
                      <td colSpan={5} style={{ textAlign: "right", paddingRight: 16, fontWeight: 800, color: "#0f172a" }}>Total Disbursed:</td>
                      <td style={{ textAlign: "right", color: "var(--be-primary, #8b1515)", fontSize: "1rem", fontWeight: 800 }}>
                        ৳ {fmt(accountLedgerExpenses.reduce((s, x) => s + Number(x.amount || 0), 0))}
                      </td>
                      <td colSpan={2}></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Modal Actions */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 20, paddingTop: 14, borderTop: "1px solid #e2e8f0" }}>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="be-nav-btn"
                  onClick={() => openExcelLanguageModal("single_account_ledger", `Expense Ledger - ${selectedAccountForLedger.name}`, "xlsx")}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                >
                  <FileTextIcon size={14} /> Download Ledger Excel
                </button>
                <button
                  type="button"
                  className="be-nav-btn"
                  onClick={() => openExcelLanguageModal("single_account_ledger", `Expense Ledger PDF - ${selectedAccountForLedger.name}`, "pdf")}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    background: "#1e293b",
                    color: "#ffffff",
                    borderColor: "#1e293b",
                    fontWeight: 700,
                  }}
                >
                  <FileTextIcon size={14} /> Download Ledger PDF
                </button>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <button
                  type="button"
                  className="be-btn"
                  style={{
                    padding: "8px 16px",
                    borderRadius: 8,
                    background: "#fee2e2",
                    color: "#b91c1c",
                    border: "1px solid #fecaca",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                  onClick={() => handleDeleteAccount(selectedAccountForLedger)}
                >
                  Delete Account
                </button>
                <button
                  type="button"
                  className="be-btn"
                  style={{ padding: "8px 20px", borderRadius: 8, background: "#e2e8f0", color: "#334155", fontWeight: 600, border: "none", cursor: "pointer" }}
                  onClick={() => setSelectedAccountForLedger(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Excel Import Modal */}
      {showImportModal && (
        <div className="ex-modal-overlay" onClick={() => !importBusy && setShowImportModal(false)}>
          <div className="ex-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ex-modal-header">
              <div>
                <h3 className="ex-modal-title">Import Expenses from Excel / CSV</h3>
                <p className="ex-modal-subtitle">Upload past business expenses &amp; optionally sync payments to dealer/supplier ledger</p>
              </div>
              <button
                type="button"
                className="ex-modal-close"
                onClick={() => !importBusy && setShowImportModal(false)}
                title="Close"
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
              >
                <XIcon size={16} />
              </button>
            </div>

            <div className="ex-modal-body">
              {importErr && (
                <div style={{ background: "#fee2e2", color: "#b91c1c", padding: "10px 14px", borderRadius: 8, marginBottom: 16, fontSize: "0.86rem", fontWeight: 600 }}>
                  {importErr}
                </div>
              )}

              {/* Dropzone */}
              <div
                className={`ex-dropzone ${dragActive ? "drag-active" : ""}`}
                onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                    handleFileSelected(e.dataTransfer.files[0]);
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={(e) => e.target.files && handleFileSelected(e.target.files[0])}
                />
                <div className="ex-dropzone-icon" style={{ display: "flex", justifyContent: "center", color: "#991b1b" }}>
                  <FolderIcon size={40} />
                </div>
                <div className="ex-dropzone-title">
                  {importPreview ? `File Loaded: ${importPreview.fileName}` : "Click or Drag & Drop Excel/CSV File Here"}
                </div>
                <div className="ex-dropzone-desc">
                  Supports .xlsx, .xls, .csv files. Columns: Date, Title, Category, Paid To, Method, From Bank, To Bank, Amount, Note
                </div>
              </div>

              {/* Options bar */}
              <div className="ex-modal-options">
                <label className="ex-sync-label">
                  <input
                    type="checkbox"
                    checked={importSyncToLedger}
                    onChange={(e) => setImportSyncToLedger(e.target.checked)}
                  />
                  <span>
                    Auto-sync matching <strong>Dealer / Supplier</strong> records to Purchase ledger
                  </span>
                </label>
                <button
                  type="button"
                  className="be-nav-btn"
                  onClick={downloadSampleTemplate}
                  style={{ fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <FileTextIcon size={13} /> Download Sample Template
                </button>
              </div>

              {/* Preview Table */}
              {importPreview && (
                <div className="ex-preview-wrap">
                  <div className="ex-preview-header">
                    <span>
                      Preview: <strong>{importPreview.rows.length} valid rows found</strong>
                      {importPreview.skipped > 0 && ` (${importPreview.skipped} empty/invalid skipped)`}
                    </span>
                    <span style={{ color: "#991b1b" }}>
                      Total: <strong>৳ {fmt(importPreview.totalAmount)}</strong>
                    </span>
                  </div>

                  <div className="ex-preview-scroll">
                    <table className="ex-preview-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Date</th>
                          <th>Title</th>
                          <th>Category</th>
                          <th>Paid To</th>
                          <th>Method / Bank</th>
                          <th>Note</th>
                          <th style={{ textAlign: "right" }}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importPreview.rows.map((r, i) => (
                          <tr key={i}>
                            <td>{i + 1}</td>
                            <td style={{ whiteSpace: "nowrap" }}>{r.date}</td>
                            <td style={{ fontWeight: 600 }}>{r.title}</td>
                            <td><span className="ex-cat-tag">{r.category}</span></td>
                            <td>
                              <span>{r.paid_to || "-"}</span>
                              {r.isDealerOrSupplier && (
                                <span className={r.clientType === "dealer" ? "ex-tag-dealer" : "ex-tag-supplier"} style={{ marginLeft: 6 }}>
                                  {r.clientType === "dealer" ? "Dealer" : "Supplier"}
                                </span>
                              )}
                            </td>
                            <td>
                              {r.payment_method === "Bank" ? (
                                <span className="ex-method-pill bank">
                                  {r.from_bank && r.to_bank ? `${r.from_bank} → ${r.to_bank}` : "Bank"}
                                </span>
                              ) : (
                                <span className="ex-method-pill">{r.payment_method}</span>
                              )}
                            </td>
                            <td style={{ color: "#64748b" }}>{r.note || "-"}</td>
                            <td style={{ textAlign: "right", fontWeight: 700 }}>৳ {fmt(r.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="ex-modal-footer">
              <button
                type="button"
                className="be-nav-btn"
                disabled={importBusy}
                onClick={() => setShowImportModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="be-btn be-btn-primary"
                disabled={!importPreview || importBusy}
                onClick={handleExecuteImport}
                style={{ padding: "8px 18px", borderRadius: 8, fontWeight: 700 }}
              >
                {importBusy
                  ? "Importing..."
                  : `Confirm & Import ${importPreview ? `(${importPreview.rows.length} Records)` : ""}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Expense Detail & Edit Popup Modal */}
      {selectedExpenseForModal && (
        <div
          className="ex-modal-overlay"
          style={{ zIndex: 10050 }}
          onClick={() => {
            if (isEditingModal && !confirm("Discard unsaved changes?")) return;
            setSelectedExpenseForModal(null);
            setIsEditingModal(false);
            setEditModalData(null);
            setModalErr("");
          }}
        >
          <div
            className="ex-modal"
            style={{ maxWidth: 650 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="ex-modal-header" style={{ background: isEditingModal ? "#fffbeb" : "#f8fafc" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <span
                  style={{
                    background: isEditingModal ? "#f59e0b" : "#991b1b",
                    color: "#ffffff",
                    padding: "3px 9px",
                    borderRadius: "6px",
                    fontSize: "0.72rem",
                    fontWeight: 800,
                    letterSpacing: "0.04em",
                    textTransform: "uppercase",
                  }}
                >
                  {isEditingModal ? "Edit Mode" : "Expense Details"}
                </span>
                <h3 className="ex-modal-title" style={{ margin: 0, color: "#0f172a", fontSize: "1.1rem" }}>
                  {isEditingModal ? "Edit Expense Entry" : selectedExpenseForModal.title}
                </h3>
              </div>
              <button
                type="button"
                className="ex-modal-close"
                onClick={() => {
                  if (isEditingModal && !confirm("Discard unsaved changes?")) return;
                  setSelectedExpenseForModal(null);
                  setIsEditingModal(false);
                  setEditModalData(null);
                  setModalErr("");
                }}
                aria-label="Close"
              >
                <XIcon size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="ex-modal-body" style={{ padding: "20px 24px" }}>
              {modalErr && (
                <div className="be-msg err" style={{ marginBottom: 16 }}>
                  {modalErr}
                </div>
              )}

              {!isEditingModal ? (
                <>
                  {/* Amount Banner */}
                  <div className="ex-detail-amount-card">
                    <div>
                      <div className="ex-detail-label">
                        {isDepositCategory(selectedExpenseForModal.category)
                          ? "Bank Deposit Amount (Fund Movement)"
                          : "Total Expense Amount"}
                      </div>
                      <div
                        className="ex-detail-amount-val"
                        style={{ color: isDepositCategory(selectedExpenseForModal.category) ? "#15803d" : undefined }}
                      >
                        ৳ {fmt(selectedExpenseForModal.amount)}
                      </div>
                    </div>
                    <span
                      className={`ex-cat-tag ${isDepositCategory(selectedExpenseForModal.category) ? "deposit" : ""}`}
                      style={{ fontSize: "0.85rem", padding: "6px 12px" }}
                    >
                      {selectedExpenseForModal.category}
                    </span>
                  </div>

                  {isDepositCategory(selectedExpenseForModal.category) && (
                    <div
                      style={{
                        background: "#f0fdf4",
                        border: "1px solid #bbf7d0",
                        borderRadius: 8,
                        padding: "9px 14px",
                        color: "#166534",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        marginBottom: 14,
                      }}
                    >
                      <strong>Bank Fund Movement:</strong> This amount was deposited into your bank account. It is tracked in your live bank balance and excluded from business expenses to avoid double counting.
                    </div>
                  )}

                  {/* Details Grid */}
                  <div className="ex-detail-grid">
                    <div className="ex-detail-item">
                      <div className="ex-detail-label">Date</div>
                      <div className="ex-detail-value">{prettyDate(selectedExpenseForModal.expense_date)} ({selectedExpenseForModal.expense_date})</div>
                    </div>

                    <div className="ex-detail-item">
                      <div className="ex-detail-label">Title</div>
                      <div className="ex-detail-value">{selectedExpenseForModal.title}</div>
                    </div>

                    <div className="ex-detail-item">
                      <div className="ex-detail-label">Paid To / Recipient</div>
                      <div className="ex-detail-value">
                        {selectedExpenseForModal.paid_to || "—"}
                        {Boolean(selectedExpenseForModal.linked_client || selectedExpenseForModal.linked_entry_id) && (
                          <span className="ex-ledger-badge" style={{ marginLeft: 6 }}>
                            <CheckIcon size={11} /> Ledger Synced
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="ex-detail-item">
                      <div className="ex-detail-label">Phone Number</div>
                      <div className="ex-detail-value">
                        {selectedExpenseForModal.phone ? (
                          <a
                            href={`tel:${selectedExpenseForModal.phone}`}
                            style={{ color: "#2563eb", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}
                          >
                            Phone: {selectedExpenseForModal.phone}
                          </a>
                        ) : (
                          "—"
                        )}
                      </div>
                    </div>

                    <div className="ex-detail-item">
                      <div className="ex-detail-label">Expense Ledger Account</div>
                      <div className="ex-detail-value" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        {(() => {
                          const matched = expenseAccounts.find(
                            (a) =>
                              (selectedExpenseForModal.account_id && a.account_id === selectedExpenseForModal.account_id) ||
                              (selectedExpenseForModal.paid_to && a.name.toLowerCase() === selectedExpenseForModal.paid_to.trim().toLowerCase())
                          );
                          if (selectedExpenseForModal.account_id || matched) {
                            return (
                              <span className="ex-acc-badge" style={{ fontSize: "0.78rem" }}>
                                {selectedExpenseForModal.account_id || matched?.account_id} • {matched?.name || selectedExpenseForModal.paid_to}
                              </span>
                            );
                          }
                          return (
                            <>
                              <span style={{ color: "#94a3b8", fontSize: "0.82rem" }}>Not in Ledger</span>
                              <button
                                type="button"
                                onClick={() => startEditingModal(selectedExpenseForModal, true)}
                                style={{
                                  padding: "3px 10px",
                                  borderRadius: 6,
                                  fontSize: "0.75rem",
                                  fontWeight: 700,
                                  background: "#fef2f2",
                                  color: "var(--be-primary, #8b1515)",
                                  border: "1px solid #fecaca",
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 4,
                                }}
                              >
                                <PlusIcon size={12} /> Add to Ledger
                              </button>
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="ex-detail-item">
                      <div className="ex-detail-label">Payment Method</div>
                      <div className="ex-detail-value">
                        {selectedExpenseForModal.payment_method || "Cash"}
                      </div>
                    </div>

                    {selectedExpenseForModal.payment_method === "Bank" && (
                      <div className="ex-detail-item">
                        <div className="ex-detail-label">Bank Channel</div>
                        <div className="ex-detail-value">
                          {selectedExpenseForModal.from_bank && selectedExpenseForModal.to_bank
                            ? `${selectedExpenseForModal.from_bank} → ${selectedExpenseForModal.to_bank}`
                            : selectedExpenseForModal.from_bank || selectedExpenseForModal.to_bank || "—"}
                        </div>
                      </div>
                    )}

                    <div className="ex-detail-item" style={{ gridColumn: "1 / -1" }}>
                      <div className="ex-detail-label">Note / Remarks</div>
                      <div className="ex-detail-value" style={{ color: selectedExpenseForModal.note ? "#0f172a" : "#94a3b8" }}>
                        {selectedExpenseForModal.note || "No remarks added"}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                /* Edit Form */
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div>
                      <label className="be-label" style={{ fontSize: "0.8rem", fontWeight: 600 }}>Date *</label>
                      <input
                        type="date"
                        className="be-input"
                        value={editModalData.expense_date}
                        onChange={(e) => setEditModalData({ ...editModalData, expense_date: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="be-label" style={{ fontSize: "0.8rem", fontWeight: 600 }}>Expense Title *</label>
                      <input
                        type="text"
                        className="be-input"
                        value={editModalData.title}
                        onChange={(e) => setEditModalData({ ...editModalData, title: e.target.value })}
                        placeholder="Expense title"
                      />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div>
                      <label className="be-label" style={{ fontSize: "0.8rem", fontWeight: 600 }}>Category *</label>
                      <select
                        className="be-input"
                        value={editModalData.category}
                        onChange={(e) => handleEditModalCategoryChange(e.target.value)}
                      >
                        {allCategories.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="be-label" style={{ fontSize: "0.8rem", fontWeight: 600 }}>Amount (৳) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="be-input"
                        value={editModalData.amount}
                        onChange={(e) => setEditModalData({ ...editModalData, amount: e.target.value })}
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  {/* Paid To with searchable dropdown */}
                  <div ref={modalPaidToRef}>
                    <label className="be-label" style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                      {isDepositCategory(editModalData.category)
                        ? "Deposited Bank Name / Account *"
                        : isEditStaffExpense
                          ? "Staff / Employee (Salary)"
                          : isEditSupplierPayment
                            ? "Supplier / Dealer Name"
                            : "Paid To / Expense Ledger Account"}
                    </label>
                    <div className="ex-paidto-wrap">
                      <input
                        type="text"
                        className="be-input"
                        placeholder={
                          isDepositCategory(editModalData.category)
                            ? "Select bank (e.g. Islami Bank, City Bank...) or type bank name..."
                            : "Select expense account, staff, supplier or type new name..."
                        }
                        value={editModalData.paid_to}
                        autoComplete="off"
                        onFocus={() => setShowModalDropdown(true)}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditModalData((prev) => {
                            let nextTitle = prev.title;
                            if (isDepositCategory(prev.category)) {
                              if (!prev.title || prev.title.startsWith("Bank Deposit -") || prev.title === "Bank Deposit") {
                                nextTitle = val.trim() ? `Bank Deposit - ${val.trim()}` : "Bank Deposit";
                              }
                            } else if (isEditStaffExpense) {
                              if (!prev.title || prev.title.startsWith("Salary -") || prev.title === "Staff Salary") {
                                nextTitle = val.trim() ? `Salary - ${val.trim()}` : `Staff Salary`;
                              }
                            } else if (isEditSupplierPayment) {
                              if (!prev.title || prev.title.startsWith("Supplier Payment -") || prev.title === "Supplier Payment") {
                                nextTitle = val.trim() ? `Supplier Payment - ${val.trim()}` : "Supplier Payment";
                              }
                            }
                            const matched = expenseAccounts.find((a) => a.name.toLowerCase() === val.trim().toLowerCase());
                            return {
                              ...prev,
                              paid_to: val,
                              to_bank: isDepositCategory(prev.category) ? val : prev.to_bank,
                              title: nextTitle,
                              account_id: matched ? matched.account_id : prev.account_id,
                            };
                          });
                          setShowModalDropdown(true);
                        }}
                      />
                      {showModalDropdown && (
                        <div className="ex-dropdown" style={{ maxHeight: 240 }}>
                          {isDepositCategory(editModalData.category) ? (
                            <>
                              <div className="ex-dropdown-header">
                                Bangladesh Popular Banks ({filteredEditBanks.length})
                              </div>
                              {filteredEditBanks.length === 0 ? (
                                <div className="ex-dropdown-empty">
                                  No preset bank found. Your custom typed bank name will be saved.
                                </div>
                              ) : (
                                filteredEditBanks.map((b) => (
                                  <div
                                    key={b}
                                    className={`ex-dropdown-item ${(editModalData.paid_to || "").trim().toLowerCase() === b.toLowerCase() ? "active" : ""}`}
                                    onClick={() => handleSelectEditModalBank(b)}
                                  >
                                    <span style={{ fontWeight: 600 }}>{b}</span>
                                    <span className="ex-tag-supplier" style={{ background: "#dcfce7", color: "#15803d" }}>Bank</span>
                                  </div>
                                ))
                              )}
                            </>
                          ) : (
                            <>
                              <div className="ex-dropdown-header">
                                Expense Accounts &amp; Ledgers ({filteredEditAccounts.length})
                              </div>
                              {filteredEditAccounts.length === 0 ? (
                                <div className="ex-dropdown-empty">
                                  No saved account found. Type name to create.
                                </div>
                              ) : (
                                filteredEditAccounts.map((acc) => (
                                  <div
                                    key={acc.account_id}
                                    className={`ex-dropdown-item ${(editModalData.paid_to || "").trim().toLowerCase() === acc.name.toLowerCase() ? "active" : ""}`}
                                    onClick={() => handleSelectEditModalAccount(acc)}
                                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
                                  >
                                    <div>
                                      <span style={{ fontWeight: 700, color: "#1e293b" }}>{acc.name}</span>
                                      <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 2, fontSize: "0.72rem", color: "#64748b" }}>
                                        <span className="ex-acc-badge">{acc.account_id}</span>
                                        {acc.phone && <span>Phone: {acc.phone}</span>}
                                        {acc.category && <span style={{ color: "#0369a1" }}>• {acc.category}</span>}
                                      </div>
                                    </div>
                                    <div style={{ textAlign: "right" }}>
                                      <div style={{ fontWeight: 700, fontSize: "0.82rem", color: "var(--be-primary, #8b1515)" }}>
                                        ৳ {fmt(acc.total_paid || 0)}
                                      </div>
                                      <div style={{ fontSize: "0.7rem", color: "#94a3b8" }}>{acc.total_entries || 0} entries</div>
                                    </div>
                                  </div>
                                ))
                              )}
                              {(editModalData.paid_to || "").trim() &&
                                !expenseAccounts.some(
                                  (a) => a.name.toLowerCase() === (editModalData.paid_to || "").trim().toLowerCase()
                                ) && (
                                  <div
                                    className="ex-dropdown-item"
                                    style={{
                                      background: "#fef2f2",
                                      color: "#991b1b",
                                      borderTop: "1px dashed #fca5a5",
                                      fontWeight: 700,
                                      cursor: "pointer",
                                    }}
                                    onClick={() => handleCreateNewAccountInEditModal((editModalData.paid_to || "").trim())}
                                  >
                                    <span>+ Create "{(editModalData.paid_to || "").trim()}" as New Expense Ledger Account</span>
                                    <span className="ex-acc-badge" style={{ background: "#fee2e2", color: "#991b1b", borderColor: "#fca5a5" }}>New Ledger</span>
                                  </div>
                                )}

                              {isEditStaffExpense && (
                                <>
                                  <div className="ex-dropdown-header" style={{ marginTop: 8 }}>
                                    Company Staff List ({filteredEditStaff.length})
                                  </div>
                                  {filteredEditStaff.map((st) => (
                                    <div
                                      key={st}
                                      className={`ex-dropdown-item ${(editModalData.paid_to || "").trim().toLowerCase() === st.toLowerCase() ? "active" : ""}`}
                                      onClick={() => handleSelectEditModalStaff(st)}
                                    >
                                      <span style={{ fontWeight: 600 }}>{st}</span>
                                      <span className="ex-tag-staff">Staff</span>
                                    </div>
                                  ))}
                                </>
                              )}

                              {isEditSupplierPayment && (
                                <>
                                  <div className="ex-dropdown-header" style={{ marginTop: 8 }}>
                                    Dealer &amp; Supplier List ({filteredEditClients.length})
                                  </div>
                                  {filteredEditClients.map((c) => {
                                    const isSup = c.type === "supplier" || c.type === "client";
                                    return (
                                      <div
                                        key={c.name}
                                        className={`ex-dropdown-item ${editModalData.paid_to === c.name ? "active" : ""}`}
                                        onClick={() => handleSelectEditModalClient(c)}
                                      >
                                        <span style={{ fontWeight: 600 }}>{c.name}</span>
                                        <span className={isSup ? "ex-tag-supplier" : "ex-tag-dealer"}>
                                          {isSup ? "Supplier" : "Dealer"}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div>
                      <label className="be-label" style={{ fontSize: "0.8rem", fontWeight: 600 }}>Payment Method</label>
                      <select
                        className="be-input"
                        value={editModalData.payment_method}
                        onChange={(e) => setEditModalData({ ...editModalData, payment_method: e.target.value })}
                      >
                        <option value="Cash">Cash</option>
                        <option value="Bank">Bank Transfer</option>
                        <option value="Cheque">Cheque</option>
                        <option value="bKash">bKash</option>
                        <option value="Nagad">Nagad</option>
                        <option value="Rocket">Rocket</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="be-label" style={{ fontSize: "0.8rem", fontWeight: 600 }}>Phone No.</label>
                      <input
                        type="tel"
                        className="be-input"
                        value={editModalData.phone}
                        onChange={(e) => setEditModalData({ ...editModalData, phone: e.target.value })}
                        placeholder="e.g. 01712345678"
                      />
                    </div>
                  </div>

                  {editModalData.payment_method === "Bank" && !isDepositCategory(editModalData.category) && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                      <div ref={modalFromBankRef}>
                        <label className="be-label" style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                          From Bank
                        </label>
                        <div className="ex-paidto-wrap">
                          <input
                            type="text"
                            className="be-input"
                            value={editModalData.from_bank}
                            placeholder="Select bank or type account..."
                            autoComplete="off"
                            onFocus={() => setShowModalFromBankDropdown(true)}
                            onChange={(e) => {
                              setEditModalData({ ...editModalData, from_bank: e.target.value });
                              setShowModalFromBankDropdown(true);
                            }}
                          />
                          {showModalFromBankDropdown && (
                            <div className="ex-dropdown" style={{ maxHeight: 200 }}>
                              <div className="ex-dropdown-header">Select Bank ({filteredModalFromBanks.length})</div>
                              {filteredModalFromBanks.length === 0 ? (
                                <div className="ex-dropdown-empty">No preset bank found. Your custom typed text will be saved.</div>
                              ) : (
                                filteredModalFromBanks.map((b) => (
                                  <div
                                    key={b}
                                    className={`ex-dropdown-item ${(editModalData.from_bank || "").trim().toLowerCase() === b.toLowerCase() ? "active" : ""}`}
                                    onClick={() => {
                                      setEditModalData((prev) => ({ ...prev, from_bank: b }));
                                      setShowModalFromBankDropdown(false);
                                    }}
                                  >
                                    <span style={{ fontWeight: 600 }}>{b}</span>
                                    <span className="ex-tag-supplier" style={{ background: "#dcfce7", color: "#15803d" }}>Bank</span>
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <div ref={modalToBankRef}>
                        <label className="be-label" style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                          To Bank / Account
                        </label>
                        <div className="ex-paidto-wrap">
                          <input
                            type="text"
                            className="be-input"
                            value={editModalData.to_bank}
                            placeholder="Select bank or type account..."
                            autoComplete="off"
                            onFocus={() => setShowModalToBankDropdown(true)}
                            onChange={(e) => {
                              setEditModalData({ ...editModalData, to_bank: e.target.value });
                              setShowModalToBankDropdown(true);
                            }}
                          />
                          {showModalToBankDropdown && (
                            <div className="ex-dropdown" style={{ maxHeight: 200 }}>
                              <div className="ex-dropdown-header">Select Bank ({filteredModalToBanks.length})</div>
                              {filteredModalToBanks.length === 0 ? (
                                <div className="ex-dropdown-empty">No preset bank found. Your custom typed text will be saved.</div>
                              ) : (
                                filteredModalToBanks.map((b) => (
                                  <div
                                    key={b}
                                    className={`ex-dropdown-item ${(editModalData.to_bank || "").trim().toLowerCase() === b.toLowerCase() ? "active" : ""}`}
                                    onClick={() => {
                                      setEditModalData((prev) => ({ ...prev, to_bank: b }));
                                      setShowModalToBankDropdown(false);
                                    }}
                                  >
                                    <span style={{ fontWeight: 600 }}>{b}</span>
                                    <span className="ex-tag-supplier" style={{ background: "#dcfce7", color: "#15803d" }}>Bank</span>
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Sync to Expense Ledger Account Checkbox */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "10px 14px",
                      borderRadius: 10,
                      background: editModalData.sync_account ? "rgba(139, 21, 21, 0.05)" : "#f8fafc",
                      border: editModalData.sync_account ? "1px solid rgba(139, 21, 21, 0.25)" : "1px solid #e2e8f0",
                      transition: "all 0.2s ease",
                    }}
                  >
                    <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(editModalData.sync_account)}
                        onChange={(e) => setEditModalData((prev) => ({ ...prev, sync_account: e.target.checked }))}
                        style={{ width: 17, height: 17, accentColor: "var(--be-primary, #8b1515)", cursor: "pointer" }}
                      />
                      <div>
                        <span style={{ fontSize: "0.86rem", fontWeight: 700, color: editModalData.sync_account ? "var(--be-primary, #8b1515)" : "#475569" }}>
                          Sync to Expense Ledger Account
                        </span>
                        <p style={{ margin: 0, fontSize: "0.74rem", color: "#64748b" }}>
                          Maintains an individual ledger record with statement downloads and balance tracking.
                        </p>
                      </div>
                    </label>
                    {editModalData.sync_account && (
                      <span className="ex-acc-badge" style={{ fontSize: "0.75rem", padding: "3px 8px" }}>
                        {editModalData.account_id || "Auto-create ID"}
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="be-label" style={{ fontSize: "0.8rem", fontWeight: 600 }}>Note / Remarks</label>
                    <input
                      type="text"
                      className="be-input"
                      value={editModalData.note}
                      onChange={(e) => setEditModalData({ ...editModalData, note: e.target.value })}
                      placeholder="Optional remarks"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="ex-modal-footer" style={{ justifyContent: "space-between" }}>
              {!isEditingModal ? (
                <>
                  <button
                    type="button"
                    onClick={handleDeleteFromModal}
                    disabled={modalBusy}
                    style={{
                      background: "#fee2e2",
                      color: "#991b1b",
                      border: "1px solid #fecaca",
                      padding: "8px 16px",
                      borderRadius: 8,
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <TrashIcon size={14} /> Delete Expense
                  </button>
                  <div style={{ display: "flex", gap: 10 }}>
                    <button
                      type="button"
                      className="be-nav-btn"
                      style={{ padding: "8px 16px" }}
                      onClick={() => setSelectedExpenseForModal(null)}
                    >
                      Close
                    </button>
                    {(() => {
                      const matched = expenseAccounts.find(
                        (a) =>
                          (selectedExpenseForModal.account_id && a.account_id === selectedExpenseForModal.account_id) ||
                          (selectedExpenseForModal.paid_to && a.name.toLowerCase() === selectedExpenseForModal.paid_to.trim().toLowerCase())
                      );
                      if (!selectedExpenseForModal.account_id && !matched) {
                        return (
                          <button
                            type="button"
                            style={{
                              background: "linear-gradient(135deg, #8b1515, #991b1b)",
                              color: "#ffffff",
                              border: "none",
                              padding: "8px 16px",
                              borderRadius: 8,
                              fontWeight: 700,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                            onClick={() => startEditingModal(selectedExpenseForModal, true)}
                          >
                            <PlusIcon size={14} /> Add to Ledger
                          </button>
                        );
                      }
                      return null;
                    })()}
                    <button
                      type="button"
                      style={{
                        background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
                        color: "#ffffff",
                        border: "none",
                        padding: "8px 18px",
                        borderRadius: 8,
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                      onClick={() => startEditingModal(selectedExpenseForModal)}
                    >
                      <EditIcon size={14} /> Edit Expense
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="be-nav-btn"
                    style={{ padding: "8px 16px" }}
                    onClick={() => {
                      setIsEditingModal(false);
                      setEditModalData(null);
                      setModalErr("");
                    }}
                    disabled={modalBusy}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    style={{
                      background: "linear-gradient(135deg, #059669, #047857)",
                      color: "#ffffff",
                      border: "none",
                      padding: "8px 20px",
                      borderRadius: 8,
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                    onClick={handleSaveEditModal}
                    disabled={modalBusy}
                  >
                    <CheckIcon size={14} /> {modalBusy ? "Saving..." : "Save Changes"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Excel Language Selection Modal & Translation Progress */}
      {excelLangModal.isOpen && (
        <div
          className="excel-lang-overlay"
          onClick={() => {
            if (!translatingExcel) setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
          }}
        >
          <div className="excel-lang-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ background: "#dcfce7", color: "#15803d", width: 38, height: 38, borderRadius: 10, display: "grid", placeItems: "center" }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: "#0f172a" }}>
                    Select Download Language
                  </h3>
                  <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "#64748b" }}>
                    {excelLangModal.title}
                  </p>
                </div>
              </div>
              {!translatingExcel && (
                <button
                  type="button"
                  onClick={() => setExcelLangModal((prev) => ({ ...prev, isOpen: false }))}
                  style={{ background: "transparent", border: "none", cursor: "pointer", color: "#94a3b8", padding: 4 }}
                >
                  <XIcon size={18} />
                </button>
              )}
            </div>

            {translatingExcel ? (
              <div style={{ padding: "16px 0", textAlign: "center" }}>
                <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#1e3a8a", marginBottom: 6 }}>
                  Translating and preparing Excel file... ({translatingProgress}%)
                </div>
                <p style={{ fontSize: "0.8rem", color: "#64748b", margin: "0 0 12px" }}>
                  Translating data entries into Bengali and styling the workbook. Please wait...
                </p>
                <div className="excel-lang-progress-track">
                  <div className="excel-lang-progress-bar" style={{ width: `${translatingProgress}%` }} />
                </div>
              </div>
            ) : (
              <>
                <p style={{ fontSize: "0.85rem", color: "#475569", margin: "10px 0 16px" }}>
                  Choose your preferred language format for this {excelLangModal.format === "pdf" ? "PDF (.pdf) document" : "Excel (.xlsx) workbook"} export:
                </p>

                <div className="excel-lang-options">
                  <button
                    type="button"
                    className="excel-lang-btn bn"
                    onClick={() => {
                      const fmt = excelLangModal.format || "xlsx";
                      if (excelLangModal.type === "salary") {
                        executeExportSalaryExcel("bn", fmt);
                      } else if (excelLangModal.type === "comparison") {
                        executeExportComparisonExcel("bn", fmt);
                      } else if (excelLangModal.type === "accounts_top_sheet") {
                        if (fmt === "pdf") exportAccountsTopSheetPdf("bn");
                        else exportAccountsTopSheetExcel("bn");
                        setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
                      } else if (excelLangModal.type === "single_account_ledger") {
                        if (fmt === "pdf") exportSingleAccountLedgerPdf(selectedAccountForLedger, accountLedgerExpenses, "bn");
                        else exportSingleAccountLedgerExcel(selectedAccountForLedger, accountLedgerExpenses, "bn");
                        setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
                      } else {
                        executeExportExcel("bn", fmt);
                      }
                    }}
                  >
                    <strong style={{ fontSize: "0.95rem", color: "#1e3a8a" }}>Bangla</strong>
                    <span className="excel-lang-badge" style={{ background: "#dbeafe", color: "#1e40af" }}>
                      Smart Translation
                    </span>
                  </button>

                  <button
                    type="button"
                    className="excel-lang-btn"
                    onClick={() => {
                      const fmt = excelLangModal.format || "xlsx";
                      if (excelLangModal.type === "salary") {
                        executeExportSalaryExcel("en", fmt);
                      } else if (excelLangModal.type === "comparison") {
                        executeExportComparisonExcel("en", fmt);
                      } else if (excelLangModal.type === "accounts_top_sheet") {
                        if (fmt === "pdf") exportAccountsTopSheetPdf("en");
                        else exportAccountsTopSheetExcel("en");
                        setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
                      } else if (excelLangModal.type === "single_account_ledger") {
                        if (fmt === "pdf") exportSingleAccountLedgerPdf(selectedAccountForLedger, accountLedgerExpenses, "en");
                        else exportSingleAccountLedgerExcel(selectedAccountForLedger, accountLedgerExpenses, "en");
                        setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
                      } else {
                        executeExportExcel("en", fmt);
                      }
                    }}
                  >
                    <strong style={{ fontSize: "0.95rem", color: "#0f172a" }}>English</strong>
                    <span className="excel-lang-badge" style={{ background: "#f1f5f9", color: "#475569" }}>
                      Original Data
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {/* Add/Edit Monthly Bill Modal */}
      {recurringModalOpen && editingRecurring && (
        <div
          onClick={() => !recurringBusy && setRecurringModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: "#fff", borderRadius: 14, width: "100%", maxWidth: 480, padding: 22, boxShadow: "0 20px 50px rgba(15,23,42,0.25)" }}
          >
            <h3 style={{ margin: "0 0 14px", fontSize: "1.05rem", fontWeight: 800 }}>
              {editingRecurring.id ? "Edit Monthly Bill" : "Add Monthly Fixed Bill"}
            </h3>
            <form onSubmit={handleSaveRecurring}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                <div className="be-field-group">
                  <label>Bill Name *</label>
                  <input
                    className="be-input"
                    required
                    placeholder="e.g. Electricity Bill"
                    value={editingRecurring.title}
                    onChange={(e) => setEditingRecurring({ ...editingRecurring, title: e.target.value })}
                  />
                </div>
                <div className="be-field-group">
                  <label>Category</label>
                  <select
                    className="be-input"
                    value={editingRecurring.category}
                    onChange={(e) => setEditingRecurring({ ...editingRecurring, category: e.target.value })}
                  >
                    {allCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                <div className="be-field-group">
                  <label>Est. Amount (৳)</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    className="be-input"
                    placeholder="0"
                    value={editingRecurring.estimated_amount}
                    onChange={(e) => setEditingRecurring({ ...editingRecurring, estimated_amount: e.target.value })}
                  />
                </div>
                <div className="be-field-group">
                  <label>Payment Method</label>
                  <select
                    className="be-input"
                    value={editingRecurring.payment_method}
                    onChange={(e) => setEditingRecurring({ ...editingRecurring, payment_method: e.target.value })}
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank">Bank</option>
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                  </select>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                <div className="be-field-group">
                  <label>Due Day of Month (1-31) *</label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    required
                    className="be-input"
                    value={editingRecurring.due_day}
                    onChange={(e) => setEditingRecurring({ ...editingRecurring, due_day: e.target.value })}
                  />
                </div>
                <div className="be-field-group">
                  <label>Warn Days Before</label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    className="be-input"
                    value={editingRecurring.remind_days}
                    onChange={(e) => setEditingRecurring({ ...editingRecurring, remind_days: e.target.value })}
                  />
                </div>
              </div>
              <div className="be-field-group" style={{ marginBottom: 14 }}>
                <label>Paid To / Provider (Optional)</label>
                <input
                  className="be-input"
                  placeholder="e.g. DESCO / ISP Name"
                  value={editingRecurring.paid_to}
                  onChange={(e) => setEditingRecurring({ ...editingRecurring, paid_to: e.target.value })}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="be-nav-btn" onClick={() => setRecurringModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" disabled={recurringBusy} className="be-btn-primary">
                  {recurringBusy ? "Saving..." : "Save Monthly Bill"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Monthly Bill Modal */}
      {payingRecurring && (
        <div
          onClick={() => !payRecurringBusy && setPayingRecurring(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: "#fff", borderRadius: 14, width: "100%", maxWidth: 420, padding: 22, boxShadow: "0 20px 50px rgba(15,23,42,0.25)" }}
          >
            <h3 style={{ margin: "0 0 6px", fontSize: "1.05rem", fontWeight: 800 }}>
              Pay Monthly Bill: {payingRecurring.title}
            </h3>
            <p style={{ margin: "0 0 14px", fontSize: "0.8rem", color: "#64748b" }}>
              This will record the expense in Expenses &amp; Cash Book and clear this month&apos;s warning.
            </p>
            <form onSubmit={handleConfirmPayRecurring}>
              <div className="be-field-group" style={{ marginBottom: 10 }}>
                <label>Payment Date *</label>
                <input
                  type="date"
                  required
                  className="be-input"
                  value={payRecurringForm.expense_date}
                  onChange={(e) => setPayRecurringForm({ ...payRecurringForm, expense_date: e.target.value })}
                />
              </div>
              <div className="be-field-group" style={{ marginBottom: 10 }}>
                <label>Actual Bill Amount (৳) *</label>
                <input
                  type="number"
                  step="any"
                  min="1"
                  required
                  className="be-input"
                  placeholder="Enter amount"
                  value={payRecurringForm.amount}
                  onChange={(e) => setPayRecurringForm({ ...payRecurringForm, amount: e.target.value })}
                />
              </div>
              <div className="be-field-group" style={{ marginBottom: 10 }}>
                <label>Payment Method</label>
                <select
                  className="be-input"
                  value={payRecurringForm.payment_method}
                  onChange={(e) => setPayRecurringForm({ ...payRecurringForm, payment_method: e.target.value })}
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank">Bank</option>
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                </select>
              </div>
              <div className="be-field-group" style={{ marginBottom: 14 }}>
                <label>Note</label>
                <input
                  className="be-input"
                  value={payRecurringForm.note}
                  onChange={(e) => setPayRecurringForm({ ...payRecurringForm, note: e.target.value })}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="be-nav-btn" onClick={() => setPayingRecurring(null)}>
                  Cancel
                </button>
                <button type="submit" disabled={payRecurringBusy} className="be-btn-primary" style={{ background: "#059669" }}>
                  {payRecurringBusy ? "Paying..." : "Confirm & Record Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

function DayGroup({ day, list, onSelect, showHeader }) {
  const dayActual = list.filter((x) => !isDepositCategory(x.category)).reduce((s, x) => s + x.amount, 0);
  const dayDeposit = list.filter((x) => isDepositCategory(x.category)).reduce((s, x) => s + x.amount, 0);

  return (
    <>
      {showHeader && (
        <tr className="ex-day-row">
          <td colSpan={5}>
            <span>{DAYS[fromStr(day).getDay()]}, {prettyDate(day)}</span>
            {dayDeposit > 0 && (
              <span style={{ fontSize: "0.76rem", fontWeight: 500, marginLeft: 10, color: "#166534" }}>
                (Expense: ৳ {fmt(dayActual)} • Bank Deposit: ৳ {fmt(dayDeposit)})
              </span>
            )}
          </td>
          <td style={{ textAlign: "right" }}>৳ {fmt(dayActual)}</td>
          <td></td>
        </tr>
      )}
      {list.map((x) => {
        const isBank = x.payment_method === "Bank";
        const hasBankPair = x.from_bank && x.to_bank;
        const isDep = isDepositCategory(x.category);
        return (
          <tr
            key={x.id}
            onClick={() => onSelect(x)}
            className="ex-row-clickable"
            title="Click to view details, edit, or delete"
            style={isDep ? { background: "rgba(240, 253, 244, 0.45)" } : undefined}
          >
            <td style={{ whiteSpace: "nowrap" }}>{prettyDate(x.expense_date)}</td>
            <td style={{ fontWeight: 600 }}>{x.title}</td>
            <td>
              <span className={`ex-cat-tag ${isDep ? "deposit" : ""}`}>{x.category}</span>
              {isDep && <span className="ex-deposit-sub">Deposit (Not Expense)</span>}
            </td>
            <td>
              <div style={{ display: "inline-flex", alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ fontWeight: 600 }}>{x.paid_to || "-"}</span>
                {Boolean(x.linked_client || x.linked_entry_id) && (
                  <span className="ex-ledger-tick" title="Recorded as payment in Purchase ledger">
                    <CheckIcon size={10} />
                  </span>
                )}
              </div>
              {x.phone && (
                <span style={{ display: "block", fontSize: "0.75rem", color: "#64748b", marginTop: 2 }}>
                  Phone: {x.phone}
                </span>
              )}
            </td>
            <td>
              {isBank ? (
                <span className="ex-method-pill bank" title={hasBankPair ? `${x.from_bank} → ${x.to_bank}` : (isDep ? `To: ${x.to_bank || x.from_bank || "Bank"}` : "Bank Transfer")}>
                  {hasBankPair ? `${x.from_bank} → ${x.to_bank}` : (x.from_bank || x.to_bank || "Bank")}
                </span>
              ) : (
                <span className="ex-method-pill">
                  {x.payment_method || "Cash"}
                </span>
              )}
            </td>
            <td style={{ textAlign: "right", fontWeight: 700, whiteSpace: "nowrap", color: isDep ? "#15803d" : undefined }}>
              ৳ {fmt(x.amount)}
            </td>
            <td style={{ color: "var(--be-text-muted)" }}>{x.note || "-"}</td>
          </tr>
        );
      })}
    </>
  );
}
