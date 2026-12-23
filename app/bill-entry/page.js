"use client";
import { useEffect, useState, useMemo, useRef, Fragment } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import TopPageNav from "@/lib/TopPageNav";
import MobileInvoicesList from "./MobileInvoicesList";
import { exportReportToPdf, aoaToPdfSheet } from "@/lib/pdfExport";
import { takaInWords } from "@/lib/words";
import * as XLSX from "xlsx-js-style";
import { XIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, BarChartIcon } from "@/lib/icons";
import { getClientCache, setClientCache } from "@/lib/clientCache";
import {
  batchTranslateTable,
  toBengaliDigits,
  toBengaliCurrency,
  translatePeriodLabel,
  applyExcelStyles,
} from "@/lib/translator";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];
const KPI_MODES = [
  { key: "day", label: "Daily" },
  { key: "week", label: "Weekly" },
  { key: "month", label: "Monthly" },
  { key: "year", label: "Yearly" },
  { key: "all", label: "All Time" },
];

const pad = (n) => String(n).padStart(2, "0");
const toStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromStr = (s) => {
  const [y, m, d] = (s || "").split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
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
const prettyDate = (s) => {
  if (!s) return "";
  const parts = s.split("-");
  if (parts.length !== 3) return s;
  const [y, m, d] = parts.map(Number);
  const dt = new Date(y, m - 1, d);
  if (isNaN(dt.getTime())) return s;
  return `${pad(dt.getDate())} ${MONTHS[dt.getMonth()].slice(0, 3)} ${dt.getFullYear()}`;
};

function getKpiRange(mode, ref) {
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

function shiftKpiRef(mode, ref, dir) {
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

const ITEM_PRESETS = [
  "Design Sheet",
  "Plain Sheet Matte",
  "GP Door Frame",
  "Cork Sheet",
  "Bata",
  "Palla Mojuri",
  "Iron Item",
  "Making Charge",
  "Profile Sheet Local",
  "Profile Sheet Imported",
  "Canopy",
  "Insulation",
  'Screw 2" China',
  'Screw 1" China',
  'Screw 2" Taiwan',
  'Screw 1" Taiwan',
  "Gum Tape",
  "Side Cap",
  "Tua",
  "Drain",
  "Almari",
  "Metal Bed",
  "Table",
  "Dolna",
  "Trunk",
  "Metal Furniture",
  "Laser Cutting Charge",
  "Box Metal Door",
  "Single Metal Door",
  "PVC Door",
  "Metal Gate",
  "Lasercutting Metal Gate",
  "Thai Window Grill",
  "Sheet Window",
  "Mobile Window",
  "MS Sheet",
  "GP Sheet",
  "C-Purlin",
  "Decking Sheet",
  "Transportation",
  "Scale",
];

const ITEM_SUGGESTED_UNIT = {
  "design sheet": "pcs",
  "plain sheet matte": "pcs",
  "gp door frame": "pcs",
  "cork sheet": "pcs",
  "bata": "pcs",
  "palla mojuri": "pcs",
  "iron item": "kg",
  "making charge": "pcs",
  "profile sheet local": "sft",
  "profile sheet imported": "sft",
  "canopy": "sft",
  "insulation": "sft",
  'screw 2" china': "pcs",
  'screw 1" china': "pcs",
  'screw 2" taiwan': "pcs",
  'screw 1" taiwan': "pcs",
  "gum tape": "pcs",
  "side cap": "rft",
  "tua": "rft",
  "drain": "rft",
  "almari": "kg",
  "metal bed": "pcs",
  "table": "pcs",
  "dolna": "pcs",
  "trunk": "pcs",
  "metal furniture": "pcs",
  "laser cutting charge": "sft",
  "box metal door": "kg",
  "single metal door": "kg",
  "pvc door": "pcs",
  "metal gate": "kg",
  "lasercutting metal gate": "sft",
  "thai window grill": "kg",
  "sheet window": "kg",
  "mobile window": "kg",
  "ms sheet": "kg",
  "gp sheet": "kg",
  "c-purlin": "kg",
  "decking sheet": "kg",
  "transportation": "trip",
  "scale": "pcs",
};

const getSuggestedUnit = (name) => {
  if (!name) return "";
  const cleaned = String(name).trim().toLowerCase().replace(/[”"″]/g, '"');
  return ITEM_SUGGESTED_UNIT[cleaned] || "";
};

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const today = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const ymd = (d) => (d || "").replace(/-/g, "");

function computeEffectiveBillValues(b) {
  const isCancelled = b?.status === "cancelled";
  const totalBill = isCancelled ? 0 : Math.round((Number(b?.total_bill) || 0) * 100) / 100;
  const payment = isCancelled
    ? (b?.cancel_refund_mode === "keep_advance" ? Math.round((Number(b?.client_payment) || 0) * 100) / 100 : 0)
    : Math.round((Number(b?.client_payment) || 0) * 100) / 100;

  const discountVal = isCancelled ? 0 : Math.round((Number(b?.discount) || 0) * 100) / 100;
  const itemsArr = Array.isArray(b?.items) ? b.items : [];
  const itemsSum = itemsArr.reduce((s, it) => {
    const hasQty = it?.quantity !== undefined && it?.quantity !== null && it?.quantity !== "";
    const hasRate = it?.rate !== undefined && it?.rate !== null && it?.rate !== "";
    const qty = hasQty ? Number(it.quantity) : 0;
    const rate = hasRate ? Number(it.rate) : 0;
    const rawSub = parseFloat(it?.subtotal) || 0;
    const sub =
      hasQty && hasRate && Number.isFinite(qty) && Number.isFinite(rate)
        ? Math.round(qty * rate * 100) / 100
        : Math.round(rawSub * 100) / 100;
    return s + sub;
  }, 0);

  const grossBill = Math.round((itemsSum + (Number(b?.labour_charge) || 0) + (Number(b?.transport_cost) || 0)) * 100) / 100;
  const settlementDiscount =
    !isCancelled && !b?.is_opening_balance && discountVal > 0 && totalBill === 0
      ? Math.max(0, Math.round((discountVal - grossBill) * 100) / 100)
      : 0;

  let net = isCancelled
    ? -payment
    : b?.is_opening_balance
      ? Math.round((Number(b?.due_advance) || (totalBill - payment)) * 100) / 100
      : Math.round((totalBill - settlementDiscount - payment) * 100) / 100;
  if (Math.abs(net) < 0.005) net = 0;

  return { isCancelled, totalBill, payment, discountVal, grossBill, settlementDiscount, net };
}

function getNormalizedCustKey(b) {
  if (b?.customer_id && String(b.customer_id).trim()) {
    return `ID:${String(b.customer_id).trim().toUpperCase()}`;
  }
  if (b?.customer_mobile && String(b.customer_mobile).trim()) {
    const clean = String(b.customer_mobile).replace(/[^0-9]/g, "");
    if (clean.length >= 6) return `MOB:${clean}`;
  }
  return `BILL:${b?.id}`;
}

// Generate Unique Customer ID: CID-MONTH-YEAR-5 Random Digits (e.g. CID-10-2026-48291)
export function generateCustomerId(mobileOrDate, dateStr) {
  const d = dateStr || (mobileOrDate && String(mobileOrDate).includes("-") ? mobileOrDate : today());
  const parts = d.split("-");
  const year = parts[0] || new Date().getFullYear();
  const month = parts[1] || String(new Date().getMonth() + 1).padStart(2, "0");
  const random5 = Math.floor(10000 + Math.random() * 90000);

  return `CID-${month}-${year}-${random5}`;
}

const emptyItem = () => ({
  name: "",
  note: "",
  quantity: "",
  unit: "pcs",
  rate: "",
  subtotal: "",
});

const defaultForm = () => ({
  bill_date: today(),
  bill_no: "",
  customer_name: "",
  customer_address: "",
  customer_mobile: "",
  customer_id: "",
  items: [emptyItem()],
  labour_charge: "",
  transport_cost: "",
  discount: "",
  client_payment: "",
  note: "",
});

const fmt = (n) =>
  Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function BillEntryPage() {
  const router = useRouter();
  const [form, setForm] = useState(defaultForm());
  const [bills, setBills] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [showCustomersModal, setShowCustomersModal] = useState(false);
  // Synchronized Duration Filter States (shared between Top Overview Cards & Invoices Table): 'all' | 'day' | 'week' | 'month' | 'year'
  const [durationMode, setDurationMode] = useState("all");
  const [tableRef, setTableRef] = useState(today());
  const tableRange = useMemo(() => getKpiRange(durationMode, tableRef), [durationMode, tableRef]);
  const kpiMode = durationMode;
  const kpiRef = tableRef;
  const kpiRange = tableRange;
  const setKpiMode = setDurationMode;
  const setKpiRef = setTableRef;

  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [modalSearch, setModalSearch] = useState("");
  const [modalBalanceFilter, setModalBalanceFilter] = useState("all");
  const [customerLedgerSort, setCustomerLedgerSort] = useState("asc"); // 'asc' = oldest first (ledger), 'desc' = newest first

  // Order Details Pop-up Modal & Inline Dropdown States
  const [selectedBillForModal, setSelectedBillForModal] = useState(null);
  const [expandedBillId, setExpandedBillId] = useState(null);
  const [isEditingModal, setIsEditingModal] = useState(false);
  const [editModalData, setEditModalData] = useState(null);
  const [modalEditBusy, setModalEditBusy] = useState(false);
  const [modalEditErr, setModalEditErr] = useState("");

  // Recycle Bin States
  const [showRecycleModal, setShowRecycleModal] = useState(false);
  const [recycleBinItems, setRecycleBinItems] = useState([]);
  const [recycleSearch, setRecycleSearch] = useState("");

  // Balance Filtering and Excel Export States
  const [balanceFilter, setBalanceFilter] = useState("all"); // 'all' | 'due' | 'advance' | 'paid'
  const [mobileVisibleCount, setMobileVisibleCount] = useState(24);
  const [showExcelMenu, setShowExcelMenu] = useState(false);
  const excelMenuRef = useRef(null);
  const submitLockRef = useRef(false);
  const desktopTableWrapRef = useRef(null);
  const desktopSentinelRef = useRef(null);
  const mobileSentinelRef = useRef(null);

  useEffect(() => {
    setMobileVisibleCount(24);
  }, [search, balanceFilter, durationMode]);

  // Sync ?view=customers & ?cid=... for dedicated Customer Directory page mode on phone
  useEffect(() => {
    function syncFromUrl() {
      const params = new URLSearchParams(window.location.search);
      if (params.get("view") === "customers") {
        setShowCustomersModal(true);
        setSelectedCustomerId(params.get("cid") || null);
      } else {
        setShowCustomersModal(false);
        setSelectedCustomerId(null);
      }
    }
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  function openCustomersDirectoryPage() {
    setShowCustomersModal(true);
    setSelectedCustomerId(null);
    setModalSearch("");
    if (typeof window !== "undefined" && window.innerWidth <= 768) {
      const url = new URL(window.location.href);
      url.searchParams.set("view", "customers");
      url.searchParams.delete("cid");
      window.history.pushState({ view: "customers" }, "", url.toString());
    }
  }

  function closeCustomersDirectoryPage() {
    setShowCustomersModal(false);
    setSelectedCustomerId(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("view") || url.searchParams.has("cid")) {
        url.searchParams.delete("view");
        url.searchParams.delete("cid");
        window.history.pushState({}, "", url.toString());
      }
    }
  }

  // Excel / PDF Language Modal States
  const [excelLangModal, setExcelLangModal] = useState({
    isOpen: false,
    mode: "auto", // 'auto' | 'filtered' | 'all' | 'due' | 'advance' | 'customer'
    customerGroup: null, // used when exporting a single customer
    format: "xlsx", // 'xlsx' | 'pdf'
    title: "Download Report",
  });
  const [translatingExcel, setTranslatingExcel] = useState(false);
  const [translatingProgress, setTranslatingProgress] = useState(0);

  // Cancel Sale Modal States
  const [cancelModalBill, setCancelModalBill] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelRefundMode, setCancelRefundMode] = useState("refunded");
  const [cancelBusy, setCancelBusy] = useState(false);

  // Previous Due / Advance Entry States
  const [prevEntry, setPrevEntry] = useState({
    date: today(),
    bill_no: "",
    amount: "",
    type: "due", // "due" | "advance"
    note: "",
  });
  const [prevEntryBusy, setPrevEntryBusy] = useState(false);
  const [prevEntryErr, setPrevEntryErr] = useState("");
  const [prevEntrySuccess, setPrevEntrySuccess] = useState("");

  // Work Order Integration States
  const [addToWorkOrder, setAddToWorkOrder] = useState(false);
  const [woDetails, setWoDetails] = useState({
    target_delivery_date: "",
    site_location: "",
    priority: "Normal",
    production_notes: "",
  });
  const [woCreatingFromBill, setWoCreatingFromBill] = useState(false);

  // Customer Merge Modal States
  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [sourceCid, setSourceCid] = useState("");
  const [targetCid, setTargetCid] = useState("");
  const [mergeBusy, setMergeBusy] = useState(false);
  const [mergeErr, setMergeErr] = useState("");
  const [mergeSuccess, setMergeSuccess] = useState("");
  const [userRole, setUserRole] = useState("admin");
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const [confirmDialog, setConfirmDialog] = useState(null);

  function showToast(message, type = "info") {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4200);
  }

  function askConfirm(message, danger = false) {
    return new Promise((resolve) => {
      setConfirmDialog({ message, danger, resolve });
    });
  }

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user?.role) setUserRole(d.user.role);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    function handleEscClose(e) {
      if (e.key !== "Escape") return;
      if (confirmDialog) {
        confirmDialog.resolve(false);
        setConfirmDialog(null);
      } else if (mergeModalOpen) {
        setMergeModalOpen(false);
      } else if (isEditingModal) {
        setIsEditingModal(false);
      } else if (selectedBillForModal) {
        setSelectedBillForModal(null);
      } else if (showRecycleModal) {
        setShowRecycleModal(false);
      } else if (showCustomersModal) {
        setShowCustomersModal(false);
      }
    }
    window.addEventListener("keydown", handleEscClose);
    return () => window.removeEventListener("keydown", handleEscClose);
  }, [confirmDialog, mergeModalOpen, isEditingModal, selectedBillForModal, showRecycleModal, showCustomersModal]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observers = [];

    if (desktopSentinelRef.current && desktopTableWrapRef.current) {
      const obsDesktop = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            setMobileVisibleCount((c) => c + 24);
          }
        },
        { root: desktopTableWrapRef.current, rootMargin: "140px" }
      );
      obsDesktop.observe(desktopSentinelRef.current);
      observers.push(obsDesktop);
    }

    if (mobileSentinelRef.current) {
      const obsMobile = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            setMobileVisibleCount((c) => c + 24);
          }
        },
        { rootMargin: "200px" }
      );
      obsMobile.observe(mobileSentinelRef.current);
      observers.push(obsMobile);
    }

    return () => observers.forEach((o) => o.disconnect());
  });

  async function handleCreateWorkOrderFromBill(b) {
    if (!(await askConfirm(`Create a Work Order for Invoice #${b.bill_no || b.id} (${b.customer_name})?`))) {
      return;
    }
    setWoCreatingFromBill(true);
    try {
      const res = await fetch("/api/work-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          bill_id: b.id,
          bill_no: b.bill_no,
          order_date: b.bill_date,
          customer_name: b.customer_name,
          customer_mobile: b.customer_mobile,
          customer_address: b.customer_address,
          items: b.items || [],
          total_amount: b.total_bill || 0,
          advance_paid: b.client_payment || 0,
          due_amount: b.due_advance || 0,
          priority: "Normal",
          status: "Pending",
          production_notes: b.note || "",
        }),
      });
      const data = await res.json();
      if (data.ok) {
        showToast(`Work Order #${data.work_order_no} created! View it in the Work Orders page.`, "success");
      } else {
        showToast(data.error || "Failed to create work order", "error");
      }
    } catch (err) {
      console.error("Error creating work order from bill:", err);
      showToast("Network error while creating work order", "error");
    } finally {
      setWoCreatingFromBill(false);
    }
  }

  // Close menus on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (excelMenuRef.current && !excelMenuRef.current.contains(e.target)) {
        setShowExcelMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load Bills and Customers from Server
  async function loadData() {
    try {
      const res = await fetch("/api/bill-entry");
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const data = await res.json();
      if (res.ok) {
        const b = data.bills || [];
        const c = data.customers || [];
        const rb = data.recycleBinItems || [];
        setBills(b);
        setCustomers(c);
        setRecycleBinItems(rb);
        setInitialLoading(false);
        setClientCache("sales_bills", b);
        setClientCache("sales_customers", c);
      } else {
        setErr(data.error || "Failed to load bills from server.");
        setInitialLoading(false);
      }
    } catch (e) {
      console.error("Failed to load bills:", e);
      setInitialLoading(false);
    }
  }

  useEffect(() => {
    const cachedBills = getClientCache("sales_bills");
    const cachedCustomers = getClientCache("sales_customers");
    if (cachedBills) {
      setBills(cachedBills);
      setInitialLoading(false);
    }
    if (cachedCustomers) {
      setCustomers(cachedCustomers);
    }
    loadData();
  }, []);

  // Collect all known unique customer profiles for auto-suggestions
  const allKnownCustomerProfiles = useMemo(() => {
    const map = new Map();
    (customers || []).forEach((c) => {
      if (c.customer_id) {
        map.set(c.customer_id.toLowerCase(), {
          customer_id: c.customer_id,
          name: c.name || "",
          mobile: c.mobile || "",
          alt_mobile: c.alt_mobile || "",
          address: c.address || "",
        });
      }
    });
    (bills || []).forEach((b) => {
      if (b.customer_id && !map.has(b.customer_id.toLowerCase())) {
        map.set(b.customer_id.toLowerCase(), {
          customer_id: b.customer_id,
          name: b.customer_name || "",
          mobile: b.customer_mobile || "",
          alt_mobile: "",
          address: b.customer_address || "",
        });
      }
    });
    return Array.from(map.values());
  }, [customers, bills]);

  // Helper to generate unique Customer ID with 5 completely random digits
  const generateUniqueCustomerId = (dateStr) => {
    let cid = "";
    let attempts = 0;
    while (attempts < 100) {
      cid = generateCustomerId(dateStr);
      const exists =
        customers.some((c) => c.customer_id && c.customer_id.toLowerCase() === cid.toLowerCase()) ||
        bills.some((b) => b.customer_id && b.customer_id.toLowerCase() === cid.toLowerCase());
      if (!exists) break;
      attempts++;
    }
    return cid;
  };

  // Handle typing or selecting Customer ID (Optional - auto-fills basic info)
  const handleCustomerIdChange = (val) => {
    const trimmed = val.trim();
    if (!trimmed) {
      setForm((prev) => ({
        ...prev,
        customer_id: "",
        customer_mobile: "",
        customer_name: "",
        customer_address: "",
      }));
      return;
    }

    const matched =
      customers.find((c) => c.customer_id && c.customer_id.toLowerCase() === trimmed.toLowerCase()) ||
      bills.find((b) => b.customer_id && b.customer_id.toLowerCase() === trimmed.toLowerCase());

    if (matched) {
      setForm((prev) => ({
        ...prev,
        customer_id: val,
        customer_mobile: matched.mobile || matched.customer_mobile || prev.customer_mobile || "",
        customer_address: matched.address || matched.customer_address || prev.customer_address || "",
        customer_name: matched.name || matched.customer_name || prev.customer_name || "",
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        customer_id: val,
      }));
    }
  };

  // Update Customer ID & info dynamically whenever mobile changes
  const handleMobileChange = (val) => {
    const rawMobile = String(val || "").replace(/[^0-9]/g, "");

    // 1) If mobile is cleared:
    if (!val || !val.trim()) {
      setForm((prev) => ({
        ...prev,
        customer_mobile: val,
        customer_id: "", // clear customer ID so previous customer past stats banner is cleared!
        customer_name: "",
        customer_address: "",
      }));
      return;
    }

    // 2) If mobile has fewer than 5 digits:
    if (rawMobile.length < 5) {
      setForm((prev) => ({
        ...prev,
        customer_mobile: val,
        customer_id: "",
      }));
      return;
    }

    // 3) Look for existing customer matching primary or alternative phone numbers
    const existing =
      customers.find((c) => {
        const m1 = String(c.mobile || "").replace(/[^0-9]/g, "");
        const m2 = String(c.alt_mobile || "").replace(/[^0-9]/g, "");
        return (m1 && m1 === rawMobile) || (m2 && m2.includes(rawMobile));
      }) ||
      bills.find((b) => String(b.customer_mobile || "").replace(/[^0-9]/g, "") === rawMobile);

    if (existing) {
      // Existing customer profile found for this mobile number!
      const cid = existing.customer_id || generateUniqueCustomerId(form.bill_date);
      setForm((prev) => ({
        ...prev,
        customer_mobile: val,
        customer_id: cid,
        customer_name: existing.name || existing.customer_name || prev.customer_name,
        customer_address: existing.address || existing.customer_address || prev.customer_address,
      }));
    } else {
      // Brand new phone number! Generate new random 5-digit ID if not already generated
      setForm((prev) => {
        const newCid =
          prev.customer_id && prev.customer_id.startsWith("CID-")
            ? prev.customer_id
            : generateUniqueCustomerId(form.bill_date);
        return {
          ...prev,
          customer_mobile: val,
          customer_id: newCid,
        };
      });
    }
  };

  // Handle typing Customer Name freely (different names can be entered for the same ID/phone without issue)
  const handleCustomerNameChange = (val) => {
    setForm((prev) => ({ ...prev, customer_name: val }));
  };

  // Past bills & ledger stats for the current Customer ID
  const customerPastBills = useMemo(() => {
    const rawMobile = String(form.customer_mobile || "").replace(/[^0-9]/g, "");
    // If mobile is less than 6 digits, do not show any past stats (clears previous customer history when editing/clearing)
    if (rawMobile.length < 6) return [];

    return bills.filter((b) => {
      if (b.status === "cancelled") return false;
      const bMobile = String(b.customer_mobile || "").replace(/[^0-9]/g, "");
      // Match by exact phone number
      if (bMobile && bMobile === rawMobile) return true;
      // Match by customer_id if phone numbers are not conflicting
      if (
        form.customer_id &&
        b.customer_id &&
        b.customer_id.trim().toLowerCase() === form.customer_id.trim().toLowerCase() &&
        (!bMobile || bMobile === rawMobile)
      ) {
        return true;
      }
      return false;
    });
  }, [form.customer_id, form.customer_mobile, bills]);

  const customerPastStats = useMemo(() => {
    if (customerPastBills.length === 0) return null;
    let totalBilled = 0;
    let totalPaid = 0;
    let netDue = 0;
    customerPastBills.forEach((b) => {
      const eff = computeEffectiveBillValues(b);
      totalBilled += eff.totalBill;
      totalPaid += eff.payment;
      netDue += eff.net;
    });
    totalBilled = Math.round(totalBilled * 100) / 100;
    totalPaid = Math.round(totalPaid * 100) / 100;
    netDue = Math.round(netDue * 100) / 100;
    if (Math.abs(netDue) < 0.005) netDue = 0;

    // Latest bill (last recorded entry)
    const sortedDesc = [...customerPastBills].sort((a, b) => {
      if (a.bill_date && b.bill_date && a.bill_date !== b.bill_date) {
        return b.bill_date.localeCompare(a.bill_date);
      }
      const idA = Number(a.id) || 0;
      const idB = Number(b.id) || 0;
      if (idA !== idB) return idB - idA;
      return (b.created_at || "").localeCompare(a.created_at || "");
    });
    const lastBill = sortedDesc[0] || null;
    const lastBillNo = lastBill?.bill_no
      ? (lastBill.bill_no.startsWith("#") ? lastBill.bill_no : `#${lastBill.bill_no}`)
      : lastBill?.id
      ? `ID #${lastBill.id}`
      : "N/A";

    return {
      count: customerPastBills.length,
      totalBilled,
      totalPaid,
      netDue,
      lastBill,
      lastBillNo,
      lastBillDate: lastBill?.bill_date || null,
    };
  }, [customerPastBills]);

  // Customer Merge Helpers
  const getCustomerSummaryByCid = (cid) => {
    if (!cid) return null;
    const cleanCid = String(cid).trim().toLowerCase();
    const profile = allKnownCustomerProfiles.find(
      (c) => c.customer_id && c.customer_id.toLowerCase() === cleanCid
    );
    const customerBills = bills.filter(
      (b) => b.status !== "cancelled" && b.customer_id && b.customer_id.trim().toLowerCase() === cleanCid
    );
    let totalBilled = 0;
    let totalPaid = 0;
    let netDue = 0;
    customerBills.forEach((b) => {
      const eff = computeEffectiveBillValues(b);
      totalBilled += eff.totalBill;
      totalPaid += eff.payment;
      netDue += eff.net;
    });
    totalBilled = Math.round(totalBilled * 100) / 100;
    totalPaid = Math.round(totalPaid * 100) / 100;
    netDue = Math.round(netDue * 100) / 100;
    if (Math.abs(netDue) < 0.005) netDue = 0;

    return {
      profile,
      billsCount: customerBills.length,
      totalBilled,
      totalPaid,
      netDue,
    };
  };

  const sourceSummary = useMemo(() => getCustomerSummaryByCid(sourceCid), [sourceCid, allKnownCustomerProfiles, bills]);
  const targetSummary = useMemo(() => getCustomerSummaryByCid(targetCid), [targetCid, allKnownCustomerProfiles, bills]);

  function openMergeModal(prefillCid = "") {
    setMergeErr("");
    setMergeSuccess("");
    if (prefillCid) {
      setSourceCid(prefillCid);
      setTargetCid("");
    } else if (form.customer_id) {
      setSourceCid(form.customer_id);
      setTargetCid("");
    } else {
      setSourceCid("");
      setTargetCid("");
    }
    setMergeModalOpen(true);
  }

  async function handleExecuteMerge() {
    if (!sourceCid.trim()) {
      setMergeErr("Please select the secondary/duplicate customer to merge");
      return;
    }
    if (!targetCid.trim()) {
      setMergeErr("Please select the primary customer account to merge into");
      return;
    }
    if (sourceCid.trim().toLowerCase() === targetCid.trim().toLowerCase()) {
      setMergeErr("Source and target customer cannot be the exact same account");
      return;
    }

    setMergeBusy(true);
    setMergeErr("");
    setMergeSuccess("");

    try {
      const res = await fetch("/api/customers/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceCustomerId: sourceCid.trim(),
          targetCustomerId: targetCid.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setMergeErr(data.error || "Failed to merge customer accounts");
        return;
      }

      setMergeSuccess(
        `Successfully merged ${data.result.sourceCustomerId} into ${data.result.targetCustomerId}! Transferred ${data.result.billsTransferred} bill(s). Secondary phone (${data.result.altMobile || "linked"}) has been preserved.`
      );

      // Reload fresh bills and customers
      await loadData();

      // If form was using the source customer, switch form to target customer
      if (form.customer_id && form.customer_id.toLowerCase() === sourceCid.trim().toLowerCase()) {
        const targetProf = allKnownCustomerProfiles.find(
          (c) => c.customer_id && c.customer_id.toLowerCase() === targetCid.trim().toLowerCase()
        );
        if (targetProf) {
          setForm((prev) => ({
            ...prev,
            customer_id: targetProf.customer_id,
            customer_name: targetProf.name || prev.customer_name,
            customer_mobile: targetProf.mobile || prev.customer_mobile,
            customer_address: targetProf.address || prev.customer_address,
          }));
        }
      }

      setTimeout(() => {
        setMergeModalOpen(false);
      }, 1800);
    } catch (err) {
      console.error("Error executing merge:", err);
      setMergeErr("Network error while merging customer accounts");
    } finally {
      setMergeBusy(false);
    }
  }

  // Multiple Items Management
  const handleAddItem = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, emptyItem()],
    }));
  };

  const handleRemoveItem = (idx) => {
    if (form.items.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const handleItemFieldChange = (idx, field, val) => {
    setForm((prev) => {
      const items = [...prev.items];
      const row = { ...items[idx], [field]: val };

      // Auto Suggest Unit when Item Name is chosen or changed
      if (field === "name") {
        const suggested = getSuggestedUnit(val);
        if (suggested) {
          row.unit = suggested;
        }
      }

      // Auto Subtotal Calculation: Quantity * Rate
      if (field === "quantity" || field === "rate" || field === "weight") {
        const qVal = field === "quantity" ? val : (row.quantity !== undefined && row.quantity !== "" ? row.quantity : row.weight);
        const q = parseFloat(qVal);
        const r = parseFloat(field === "rate" ? val : row.rate);

        if (!isNaN(q) && q > 0 && !isNaN(r) && r > 0) {
          row.subtotal = (q * r).toFixed(2);
        }
      }

      items[idx] = row;
      return { ...prev, items };
    });
  };

  // Dynamic Calculation of Totals
  const itemsSubtotal = useMemo(() => {
    return (form.items || []).reduce((sum, it) => {
      const v = parseFloat(it.subtotal);
      return sum + (isNaN(v) ? 0 : v);
    }, 0);
  }, [form.items]);

  const labour = parseFloat(form.labour_charge) || 0;
  const transport = parseFloat(form.transport_cost) || 0;
  const discount = parseFloat(form.discount) || 0;
  const totalBill = Math.round(Math.max(0, itemsSubtotal + labour + transport - discount) * 100) / 100;

  const payment = Math.round((parseFloat(form.client_payment) || 0) * 100) / 100;
  let dueAdvance = Math.round((itemsSubtotal + labour + transport - discount - payment) * 100) / 100; // > 0 => Due, < 0 => Advance
  if (Math.abs(dueAdvance) < 0.005) dueAdvance = 0;

  // In Words Conversions
  const totalBillInWords = useMemo(() => {
    return totalBill > 0 ? takaInWords(totalBill) : "Zero taka only.";
  }, [totalBill]);

  const dueAdvanceInWords = useMemo(() => {
    if (dueAdvance >= 0.005) {
      return takaInWords(dueAdvance);
    } else if (dueAdvance <= -0.005) {
      return takaInWords(Math.abs(dueAdvance));
    }
    return "Nil / Full Paid";
  }, [dueAdvance]);

  // Submit and Save Bill
  async function handleSubmit(e) {
    e.preventDefault();
    if (submitLockRef.current || busy) return;

    if (!form.customer_name.trim()) {
      setErr("Please enter customer name.");
      return;
    }

    if (!form.customer_mobile.trim()) {
      setErr("Please enter customer mobile number.");
      return;
    }

    if (labour < 0 || transport < 0 || discount < 0 || payment < 0) {
      setErr("Charges, discount, and payment cannot be negative.");
      return;
    }

    const pastDue = (customerPastStats && customerPastStats.netDue > 0) ? customerPastStats.netDue : 0;
    const maxDiscount = itemsSubtotal + labour + transport + pastDue;
    if (discount > maxDiscount && maxDiscount > 0) {
      setErr(pastDue > 0
        ? `Discount cannot exceed total payable (Bill ৳${formatNum(itemsSubtotal + labour + transport)} + Previous Due ৳${formatNum(pastDue)}).`
        : "Discount cannot exceed the gross bill total.");
      return;
    }

    submitLockRef.current = true;
    setBusy(true);
    setErr("");
    setSuccessMsg("");

    try {
      const finalCid = form.customer_id.trim() || generateUniqueCustomerId(form.customer_mobile, form.bill_date);
      const payload = {
        ...form,
        customer_id: finalCid,
        labour_charge: labour,
        transport_cost: transport,
        discount: discount,
        total_bill: totalBill,
        client_payment: payment,
        due_advance: dueAdvance,
      };

      const res = await fetch("/api/bill-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        router.replace("/");
        return;
      }

      const result = await res.json();
      if (!res.ok) {
        setErr(result.error || "Failed to save bill");
      } else {
        const warnings = [];
        // If previous due/advance was also filled out, record it too
        if (prevEntry.bill_no.trim() && parseFloat(prevEntry.amount) > 0 && prevEntry.date) {
          try {
            const isDue = prevEntry.type === "due";
            const pAmt = parseFloat(prevEntry.amount);
            const prevPayload = {
              bill_date: prevEntry.date,
              bill_no: prevEntry.bill_no.trim(),
              customer_name: form.customer_name.trim(),
              customer_address: form.customer_address.trim(),
              customer_mobile: form.customer_mobile.trim(),
              customer_id: finalCid,
              items: [
                {
                  name: isDue ? "Previous Due Balance" : "Previous Advance Payment",
                  note: prevEntry.note.trim() || (isDue ? "Recorded previous due" : "Recorded previous advance"),
                  quantity: 1,
                  unit: "item",
                  rate: pAmt,
                  subtotal: pAmt,
                },
              ],
              labour_charge: 0,
              transport_cost: 0,
              discount: 0,
              total_bill: isDue ? pAmt : 0,
              client_payment: isDue ? 0 : pAmt,
              due_advance: isDue ? pAmt : -pAmt,
              note: prevEntry.note.trim() || (isDue ? `Previous Due Balance (Ref Bill #${prevEntry.bill_no.trim()})` : `Previous Advance Received (Ref Bill #${prevEntry.bill_no.trim()})`),
              is_opening_balance: true,
            };
            const prevRes = await fetch("/api/bill-entry", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(prevPayload),
            });
            if (!prevRes.ok) {
              const prevErrData = await prevRes.json().catch(() => ({}));
              warnings.push(`Previous entry failed: ${prevErrData.error || prevRes.status}`);
            } else {
              setPrevEntry({
                date: today(),
                bill_no: "",
                amount: "",
                type: "due",
                note: "",
              });
            }
          } catch (peErr) {
            console.error("Error saving accompanying previous entry:", peErr);
            warnings.push("Previous entry failed to save.");
          }
        }

        if (addToWorkOrder) {
          try {
            const woRes = await fetch("/api/work-orders", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "create",
                bill_id: result.id,
                bill_no: form.bill_no,
                order_date: form.bill_date,
                customer_name: form.customer_name,
                customer_mobile: form.customer_mobile,
                customer_address: form.customer_address,
                items: form.items || [],
                total_amount: totalBill,
                advance_paid: payment,
                due_amount: dueAdvance,
                target_delivery_date: woDetails.target_delivery_date || null,
                site_location: woDetails.site_location || "",
                priority: woDetails.priority || "Normal",
                production_notes: woDetails.production_notes || "",
              }),
            });
            if (!woRes.ok) {
              const woErrData = await woRes.json().catch(() => ({}));
              warnings.push(`Work Order failed: ${woErrData.error || woRes.status}`);
            }
          } catch (woErr) {
            console.error("Error creating work order from bill submit:", woErr);
            warnings.push("Work Order failed to save.");
          }
        }

        if (warnings.length > 0) {
          setErr(`Bill #${form.bill_no || "saved"} was saved, but: ${warnings.join(" | ")}`);
        } else {
          setSuccessMsg(`Bill #${form.bill_no || "saved"} recorded successfully!${addToWorkOrder ? " (Added to Work Order list)" : ""}`);
        }
        // Reset form for next entry
        setForm(defaultForm());
        setAddToWorkOrder(false);
        setWoDetails({
          target_delivery_date: "",
          site_location: "",
          priority: "Normal",
          production_notes: "",
        });
        await loadData();
      }
    } catch (error) {
      setErr(error.message || "An unexpected error occurred");
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  }

  // Handle Save Previous Due / Advance independently
  async function handleSavePrevEntry(e) {
    if (e) e.preventDefault();
    if (submitLockRef.current || prevEntryBusy) return;
    setPrevEntryErr("");
    setPrevEntrySuccess("");

    if (!form.customer_mobile.trim()) {
      setPrevEntryErr("Customer Mobile No. is required in Section 1 to assign this entry.");
      return;
    }
    if (!form.customer_name.trim()) {
      setPrevEntryErr("Customer Name is required in Section 1 to assign this entry.");
      return;
    }
    if (!prevEntry.date) {
      setPrevEntryErr("Please select the date when the previous transaction occurred.");
      return;
    }
    if (!prevEntry.bill_no.trim()) {
      setPrevEntryErr("Please enter the previous Bill No. / Memo No.");
      return;
    }
    const amt = parseFloat(prevEntry.amount);
    if (isNaN(amt) || amt <= 0) {
      setPrevEntryErr("Please enter a valid amount greater than 0.");
      return;
    }

    submitLockRef.current = true;
    setPrevEntryBusy(true);

    try {
      const finalCid = form.customer_id.trim() || generateUniqueCustomerId(form.customer_mobile, prevEntry.date);
      const isDue = prevEntry.type === "due";
      const total_bill = isDue ? amt : 0;
      const client_payment = isDue ? 0 : amt;
      const due_advance = isDue ? amt : -amt;

      const itemName = isDue ? "Previous Due Balance" : "Previous Advance Payment";
      const defaultNote = isDue
        ? `Previous Due Balance (Ref Bill #${prevEntry.bill_no.trim()})`
        : `Previous Advance Received (Ref Bill #${prevEntry.bill_no.trim()})`;

      const payload = {
        bill_date: prevEntry.date,
        bill_no: prevEntry.bill_no.trim(),
        customer_name: form.customer_name.trim(),
        customer_address: form.customer_address.trim(),
        customer_mobile: form.customer_mobile.trim(),
        customer_id: finalCid,
        items: [
          {
            name: itemName,
            note: prevEntry.note.trim() || (isDue ? "Recorded previous due" : "Recorded previous advance"),
            quantity: 1,
            unit: "item",
            rate: amt,
            subtotal: amt,
          },
        ],
        labour_charge: 0,
        transport_cost: 0,
        discount: 0,
        total_bill,
        client_payment,
        due_advance,
        note: prevEntry.note.trim() || defaultNote,
        is_opening_balance: true,
      };

      const res = await fetch("/api/bill-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        router.replace("/");
        return;
      }

      const result = await res.json();
      if (!res.ok) {
        setPrevEntryErr(result.error || "Failed to save previous entry");
      } else {
        setPrevEntrySuccess(
          `Previous ${isDue ? "Due" : "Advance"} of ৳ ${fmt(amt)} recorded on ${prettyDate(prevEntry.date)} for ${form.customer_name}!`
        );
        setPrevEntry({
          date: today(),
          bill_no: "",
          amount: "",
          type: "due",
          note: "",
        });
        await loadData();
      }
    } catch (error) {
      setPrevEntryErr(error.message || "An unexpected error occurred");
    } finally {
      submitLockRef.current = false;
      setPrevEntryBusy(false);
    }
  }

  // Cancel / Restore Sale Handlers
  function openCancelModal(b) {
    setCancelModalBill(b);
    setCancelReason("");
    setCancelRefundMode("refunded");
  }

  async function handleConfirmCancelBill(e) {
    e.preventDefault();
    if (!cancelModalBill) return;
    setCancelBusy(true);
    try {
      const res = await fetch(`/api/bill-entry/${cancelModalBill.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cancel",
          reason: cancelReason,
          refundMode: Number(cancelModalBill.client_payment || 0) > 0 ? cancelRefundMode : "refunded",
        }),
      });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || "Failed to cancel sale", "error");
        return;
      }
      setSuccessMsg(`Bill #${cancelModalBill.bill_no || cancelModalBill.id} marked as Cancelled.`);
      setCancelModalBill(null);
      setSelectedBillForModal(null);
      await loadData();
    } catch (err) {
      showToast("Failed to cancel sale: " + err.message, "error");
    } finally {
      setCancelBusy(false);
    }
  }

  async function handleRestoreCancelledBill(b) {
    if (!(await askConfirm(`Restore Cancelled Bill #${b.bill_no || b.id} back to Active?`, false))) return;
    try {
      const res = await fetch(`/api/bill-entry/${b.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || "Failed to restore sale", "error");
        return;
      }
      setSuccessMsg(`Bill #${b.bill_no || b.id} restored to Active.`);
      setSelectedBillForModal(null);
      await loadData();
    } catch (err) {
      showToast("Failed to restore sale: " + err.message, "error");
    }
  }

  // Delete Bill (Moves to Recycle Bin)
  async function handleDelete(id, bNo) {
    if (!(await askConfirm(`Move Bill #${bNo || id} to Recycle Bin?`, true))) return false;
    try {
      const res = await fetch(`/api/bill-entry/${id}`, { method: "DELETE" });
      if (res.status === 401) {
        router.replace("/");
        return false;
      }
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || "Failed to delete bill", "error");
        return false;
      }
      setSuccessMsg(`Bill #${bNo || id} moved to Recycle Bin.`);
      await loadData();
      return true;
    } catch (e) {
      showToast("Failed to delete bill: " + e.message, "error");
      return false;
    }
  }

  // Modal Edit Handlers
  const startEditingModal = (b) => {
    setIsEditingModal(true);
    setModalEditErr("");
    setEditModalData({
      id: b.id,
      bill_no: b.bill_no || "",
      bill_date: b.bill_date || today(),
      customer_name: b.customer_name || "",
      customer_mobile: b.customer_mobile || "",
      customer_id: b.customer_id || "",
      customer_address: b.customer_address || "",
      items: Array.isArray(b.items) && b.items.length > 0
        ? b.items.map((it) => ({
            name: it.name || "",
            note: it.note || "",
            quantity: it.quantity !== undefined && it.quantity !== null && it.quantity !== "" ? String(it.quantity) : (it.weight !== undefined && it.weight !== null ? String(it.weight) : ""),
            unit: it.unit || "pcs",
            rate: it.rate !== undefined && it.rate !== null ? String(it.rate) : "",
            subtotal: it.subtotal !== undefined && it.subtotal !== null ? String(it.subtotal) : "",
          }))
        : [emptyItem()],
      labour_charge: b.labour_charge !== undefined && b.labour_charge !== null ? String(b.labour_charge) : "",
      transport_cost: b.transport_cost !== undefined && b.transport_cost !== null ? String(b.transport_cost) : "",
      discount: b.discount !== undefined && b.discount !== null ? String(b.discount) : "",
      client_payment: b.client_payment !== undefined && b.client_payment !== null ? String(b.client_payment) : "",
      note: b.note || "",
    });
  };

  const handleModalItemChange = (idx, field, val) => {
    setEditModalData((prev) => {
      const items = [...prev.items];
      const row = { ...items[idx], [field]: val };

      // Auto Suggest Unit when Item Name is chosen or changed in modal
      if (field === "name") {
        const suggested = getSuggestedUnit(val);
        if (suggested) {
          row.unit = suggested;
        }
      }

      // Auto Subtotal Calculation: Quantity * Rate
      if (field === "quantity" || field === "rate" || field === "weight") {
        const qVal = field === "quantity" ? val : (row.quantity !== undefined && row.quantity !== "" ? row.quantity : row.weight);
        const q = parseFloat(qVal);
        const r = parseFloat(field === "rate" ? val : row.rate);

        if (!isNaN(q) && q > 0 && !isNaN(r) && r > 0) {
          row.subtotal = (q * r).toFixed(2);
        }
      }

      items[idx] = row;
      return { ...prev, items };
    });
  };

  const handleModalAddItem = () => {
    setEditModalData((prev) => ({
      ...prev,
      items: [...prev.items, emptyItem()],
    }));
  };

  const handleModalRemoveItem = (idx) => {
    setEditModalData((prev) => {
      if (prev.items.length <= 1) return prev;
      return {
        ...prev,
        items: prev.items.filter((_, i) => i !== idx),
      };
    });
  };

  const handleModalMobileChange = (val) => {
    const rawMobile = String(val || "").replace(/[^0-9]/g, "");

    setEditModalData((prev) => {
      if (!prev) return prev;

      if (rawMobile.length < 5) {
        return {
          ...prev,
          customer_mobile: val,
          customer_id: "",
        };
      }

      // Check if existing customer has this phone number
      const existing =
        customers.find((c) => String(c.mobile || "").replace(/[^0-9]/g, "") === rawMobile) ||
        bills.find((b) => String(b.customer_mobile || "").replace(/[^0-9]/g, "") === rawMobile);

      if (existing) {
        const cid = existing.customer_id || generateUniqueCustomerId(val, prev.bill_date);
        return {
          ...prev,
          customer_mobile: val,
          customer_id: cid,
          customer_name: existing.name || existing.customer_name || prev.customer_name,
          customer_address: existing.address || existing.customer_address || prev.customer_address,
        };
      } else {
        const newCid = generateUniqueCustomerId(val, prev.bill_date);
        return {
          ...prev,
          customer_mobile: val,
          customer_id: newCid,
        };
      }
    });
  };

  const handleModalCustomerIdChange = (val) => {
    const trimmed = (val || "").trim();

    setEditModalData((prev) => {
      if (!prev) return prev;

      if (!trimmed) {
        return {
          ...prev,
          customer_id: val,
        };
      }

      const matched =
        customers.find((c) => c.customer_id && c.customer_id.toLowerCase() === trimmed.toLowerCase()) ||
        bills.find((b) => b.customer_id && b.customer_id.toLowerCase() === trimmed.toLowerCase());

      if (matched) {
        return {
          ...prev,
          customer_id: val,
          customer_mobile: matched.mobile || matched.customer_mobile || prev.customer_mobile,
          customer_name: matched.name || matched.customer_name || prev.customer_name,
          customer_address: matched.address || matched.customer_address || prev.customer_address,
        };
      }

      return {
        ...prev,
        customer_id: val,
      };
    });
  };

  const handleModalDateChange = (val) => {
    setEditModalData((prev) => {
      if (!prev) return prev;

      let cid = prev.customer_id;
      const rawMobile = String(prev.customer_mobile || "").replace(/[^0-9]/g, "");
      if (rawMobile.length >= 5) {
        if (!cid || cid.startsWith("CID-")) {
          cid = generateUniqueCustomerId(prev.customer_mobile, val);
        }
      }

      return {
        ...prev,
        bill_date: val,
        customer_id: cid,
      };
    });
  };

  async function handleSaveModalEdit() {
    if (submitLockRef.current || modalEditBusy) return;
    if (!editModalData.customer_name.trim()) {
      setModalEditErr("Customer Name is required.");
      return;
    }
    if (!editModalData.customer_mobile.trim()) {
      setModalEditErr("Customer Mobile is required.");
      return;
    }

    const editSubtotal = (editModalData.items || []).reduce((sum, it) => {
      const v = parseFloat(it.subtotal);
      return sum + (isNaN(v) ? 0 : v);
    }, 0);
    const l = parseFloat(editModalData.labour_charge) || 0;
    const t = parseFloat(editModalData.transport_cost) || 0;
    const d = parseFloat(editModalData.discount) || 0;
    const p = Math.round((parseFloat(editModalData.client_payment) || 0) * 100) / 100;

    if (l < 0 || t < 0 || d < 0 || p < 0) {
      setModalEditErr("Charges, discount, and payment cannot be negative.");
      return;
    }
    const currentPrevDue = (selectedBillForModal && Number(selectedBillForModal.prevBalance) > 0)
      ? Number(selectedBillForModal.prevBalance)
      : 0;
    const maxDiscount = editSubtotal + l + t + currentPrevDue;
    if (d > maxDiscount && maxDiscount > 0) {
      setModalEditErr(currentPrevDue > 0
        ? `Discount cannot exceed total payable (Bill ৳${editSubtotal + l + t} + Previous Due ৳${currentPrevDue}).`
        : "Discount cannot exceed the gross bill total.");
      return;
    }

    submitLockRef.current = true;
    setModalEditBusy(true);
    setModalEditErr("");

    try {
      const computedTotalBill = Math.round(Math.max(0, editSubtotal + l + t - d) * 100) / 100;
      let computedDueAdvance = Math.round((editSubtotal + l + t - d - p) * 100) / 100;
      if (Math.abs(computedDueAdvance) < 0.005) computedDueAdvance = 0;

      const payload = {
        id: editModalData.id,
        bill_date: editModalData.bill_date,
        bill_no: editModalData.bill_no,
        customer_name: editModalData.customer_name.trim(),
        customer_address: editModalData.customer_address.trim(),
        customer_mobile: editModalData.customer_mobile.trim(),
        customer_id: editModalData.customer_id.trim() || generateUniqueCustomerId(editModalData.customer_mobile, editModalData.bill_date),
        items: editModalData.items,
        labour_charge: l,
        transport_cost: t,
        discount: d,
        total_bill: computedTotalBill,
        client_payment: p,
        due_advance: computedDueAdvance,
        note: editModalData.note.trim(),
      };

      const res = await fetch("/api/bill-entry", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update bill");
      }

      await loadData();

      setSelectedBillForModal((prev) => ({
        ...prev,
        ...payload,
        dueThisBill: computedDueAdvance > 0 ? computedDueAdvance : 0,
        advanceThisBill: computedDueAdvance < 0 ? Math.abs(computedDueAdvance) : 0,
        runningBalance: (prev?.prevBalance || 0) + computedDueAdvance,
      }));

      setIsEditingModal(false);
      setSuccessMsg("Bill updated successfully!");
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err) {
      setModalEditErr(err.message || "Failed to save changes");
    } finally {
      submitLockRef.current = false;
      setModalEditBusy(false);
    }
  }

  // Recycle Bin Handlers
  async function handleRestoreBill(id, bNo) {
    try {
      setBusy(true);
      const res = await fetch("/api/bill-entry/recycle-bin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore", id }),
      });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error || "Failed to restore bill", "error");
        return;
      }
      setSuccessMsg(`Bill #${bNo || id} restored successfully!`);
      await loadData();
    } catch (e) {
      showToast("Failed to restore bill: " + e.message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function handlePermanentDeleteBill(id, bNo) {
    if (
      !(await askConfirm(
        `PERMANENTLY delete Bill #${bNo || id}?\n\nThis action CANNOT be undone and will permanently remove this bill from the database!`,
        true
      ))
    ) {
      return;
    }
    try {
      setBusy(true);
      const res = await fetch("/api/bill-entry/recycle-bin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "permanent_delete", id }),
      });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error || "Failed to delete permanently", "error");
        return;
      }
      setSuccessMsg(`Bill #${bNo || id} permanently deleted.`);
      await loadData();
    } catch (e) {
      showToast("Failed to permanently delete bill: " + e.message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleRestoreAll() {
    if (!(await askConfirm("Restore ALL items from the Recycle Bin?"))) return;
    try {
      setBusy(true);
      const res = await fetch("/api/bill-entry/recycle-bin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore_all" }),
      });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error || "Failed to restore all items", "error");
        return;
      }
      setSuccessMsg("All bills from Recycle Bin have been restored!");
      await loadData();
    } catch (e) {
      showToast("Failed to restore all: " + e.message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleEmptyRecycleBin() {
    if (
      !(await askConfirm(
        "EMPTY the Recycle Bin?\n\nAll deleted bills will be PERMANENTLY removed and cannot be recovered!",
        true
      ))
    ) {
      return;
    }
    try {
      setBusy(true);
      const res = await fetch("/api/bill-entry/recycle-bin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "empty" }),
      });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error || "Failed to empty recycle bin", "error");
        return;
      }
      setSuccessMsg("Recycle Bin has been emptied.");
      await loadData();
    } catch (e) {
      showToast("Failed to empty recycle bin: " + e.message, "error");
    } finally {
      setBusy(false);
    }
  }

  const filteredRecycleItems = useMemo(() => {
    if (!recycleSearch || !recycleSearch.trim()) return recycleBinItems;
    const q = recycleSearch.trim().toLowerCase();
    return recycleBinItems.filter(
      (b) =>
        (b.customer_name && b.customer_name.toLowerCase().includes(q)) ||
        (b.customer_mobile && b.customer_mobile.toLowerCase().includes(q)) ||
        (b.customer_id && b.customer_id.toLowerCase().includes(q)) ||
        (b.bill_no && b.bill_no.toLowerCase().includes(q))
    );
  }, [recycleBinItems, recycleSearch]);

  // Safe Items parser
  function parseItems(raw) {
    if (Array.isArray(raw)) return raw;
    if (typeof raw === "string") {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
    return [];
  }

  // Compute chronological running balance for each customer (calculating with previous due/advance)
  const billsWithBalance = useMemo(() => {
    if (!bills || bills.length === 0) return [];

    // Group bills by normalized customer key
    const customerBillsMap = new Map();
    bills.forEach((b) => {
      const key = getNormalizedCustKey(b);
      if (!customerBillsMap.has(key)) {
        customerBillsMap.set(key, []);
      }
      customerBillsMap.get(key).push(b);
    });

    // Map of bill id -> { prevBalance, billNet, runningBalance }
    const balanceInfoMap = new Map();

    customerBillsMap.forEach((cList) => {
      // Sort this customer's bills chronologically (oldest first)
      const sorted = [...cList].sort((a, b) => {
        if (a.bill_date && b.bill_date && a.bill_date !== b.bill_date) {
          return a.bill_date.localeCompare(b.bill_date);
        }
        const idA = Number(a.id) || 0;
        const idB = Number(b.id) || 0;
        if (idA !== idB) return idA - idB;
        return (a.created_at || "").localeCompare(b.created_at || "");
      });

      let running = 0;
      sorted.forEach((b) => {
        const prev = running;
        const { isCancelled, totalBill, payment, settlementDiscount, net: effNet } = computeEffectiveBillValues(b);
        let net = effNet;

        let dueThisBill = 0;
        let advanceThisBill = 0;
        let dueReceived = 0;

        if (totalBill - payment - settlementDiscount >= 0.005) {
          const shortfall = Math.round((totalBill - payment - settlementDiscount) * 100) / 100;
          if (prev <= -0.005) {
            // Customer had previous advance balance
            const availableAdvance = Math.abs(prev);
            if (availableAdvance >= shortfall) {
              dueThisBill = 0;
            } else {
              dueThisBill = Math.round((shortfall - availableAdvance) * 100) / 100;
            }
          } else {
            dueThisBill = shortfall;
          }
        } else if (payment + settlementDiscount - totalBill >= 0.005) {
          const cashExcess = Math.max(0, Math.round((payment - totalBill) * 100) / 100);
          const totalCredit = Math.round((cashExcess + settlementDiscount) * 100) / 100;
          if (prev >= 0.005) {
            dueReceived = Math.round(Math.min(prev, cashExcess) * 100) / 100;
            advanceThisBill = Math.round(Math.max(0, totalCredit - prev) * 100) / 100;
          } else {
            advanceThisBill = totalCredit;
          }
        }

        running = Math.round((running + net) * 100) / 100;
        if (Math.abs(running) < 0.005) running = 0;
        balanceInfoMap.set(b.id, {
          prevBalance: prev,
          billNet: net,
          runningBalance: running,
          dueThisBill,
          advanceThisBill,
          dueReceived,
          settlementDiscount,
          isCancelled,
          effectiveTotalBill: totalBill,
          effectivePayment: payment,
          effectiveDueAdvance: net,
        });
      });

      // The final 'running' value is the customer's CURRENT final balance!
      // The last item in sorted is the customer's LATEST bill:
      if (sorted.length > 0) {
        const latestBill = sorted[sorted.length - 1];
        const latestInfo = balanceInfoMap.get(latestBill.id);
        if (latestInfo) {
          latestInfo.isLatestBillForCustomer = true;
          latestInfo.customerFinalBalance = running;
        }
      }
    });

    return bills.map((b) => {
      const fallbackDiff = Math.round(((Number(b.total_bill) || 0) - (Number(b.client_payment) || 0)) * 100) / 100;
      const info = balanceInfoMap.get(b.id) || {
        prevBalance: 0,
        billNet: Number(b.due_advance) || 0,
        runningBalance: Number(b.due_advance) || 0,
        dueThisBill: fallbackDiff >= 0.005 ? fallbackDiff : 0,
        advanceThisBill: fallbackDiff <= -0.005 ? Math.abs(fallbackDiff) : 0,
        dueReceived: 0,
        isLatestBillForCustomer: false,
        customerFinalBalance: Number(b.due_advance) || 0,
      };
      return {
        ...b,
        prevBalance: info.prevBalance,
        billNet: info.billNet,
        runningBalance: info.runningBalance,
        dueThisBill: info.dueThisBill,
        advanceThisBill: info.advanceThisBill,
        dueReceived: info.dueReceived,
        isLatestBillForCustomer: Boolean(info.isLatestBillForCustomer),
        customerFinalBalance: Number(info.customerFinalBalance ?? info.runningBalance ?? 0),
      };
    });
  }, [bills]);

  // Group all records by Customer ID
  const customerIdGroups = useMemo(() => {
    const map = new Map();

    // 1. From customers table (normalized uppercase key)
    (customers || []).forEach((c) => {
      if (!c.customer_id) return;
      const cid = c.customer_id.trim();
      const mapKey = `ID:${cid.toUpperCase()}`;
      if (!map.has(mapKey)) {
        map.set(mapKey, {
          customerId: cid,
          primaryName: c.name || "Customer",
          allNames: new Set(c.name ? [c.name] : []),
          mobile: c.mobile || "",
          address: c.address || "",
          bills: [],
          totalBilled: 0,
          totalPaid: 0,
          netDue: 0,
        });
      }
    });

    // 2. From bills table (with calculated running balances)
    (billsWithBalance || []).forEach((b) => {
      const mapKey = getNormalizedCustKey(b);
      const displayCid = (b.customer_id && b.customer_id.trim()) || (b.customer_mobile ? `M-${b.customer_mobile.trim()}` : `GUEST-${b.id}`);
      if (!map.has(mapKey)) {
        map.set(mapKey, {
          customerId: displayCid,
          primaryName: b.customer_name || "Customer",
          allNames: new Set(),
          mobile: b.customer_mobile || "",
          address: b.customer_address || "",
          bills: [],
          totalBilled: 0,
          totalPaid: 0,
          netDue: 0,
        });
      }
      const entry = map.get(mapKey);
      if (b.customer_name) entry.allNames.add(b.customer_name);
      if (b.customer_mobile) entry.mobile = b.customer_mobile;
      if (!entry.address && b.customer_address) entry.address = b.customer_address;
      entry.bills.push(b);
      entry.totalBilled = Math.round((entry.totalBilled + (Number(b.effectiveTotalBill ?? b.total_bill) || 0)) * 100) / 100;
      entry.totalPaid = Math.round((entry.totalPaid + (Number(b.effectivePayment ?? b.client_payment) || 0)) * 100) / 100;
      entry.netDue = Math.round((entry.netDue + (Number(b.effectiveDueAdvance ?? b.due_advance) || 0)) * 100) / 100;
      if (Math.abs(entry.netDue) < 0.005) entry.netDue = 0;
    });

    return Array.from(map.values())
      .map((item) => {
        const namesList = Array.from(item.allNames || []);
        return {
          ...item,
          namesList,
          displayName: namesList[0] || item.primaryName || "Customer",
        };
      })
      .sort((a, b) => b.bills.length - a.bills.length || (a.customerId || "").localeCompare(b.customerId || ""));
  }, [customers, billsWithBalance]);

  // Filtered customer groups for modal search & balance filter
  const filteredCustomerGroups = useMemo(() => {
    return customerIdGroups.filter((g) => {
      const net = Number(g.netDue) || 0;
      if (modalBalanceFilter === "due" && net <= 0) return false;
      if (modalBalanceFilter === "advance" && net >= 0) return false;

      if (!modalSearch.trim()) return true;
      const q = modalSearch.toLowerCase();
      return (
        (g.customerId || "").toLowerCase().includes(q) ||
        (g.displayName || "").toLowerCase().includes(q) ||
        (g.mobile || "").toLowerCase().includes(q) ||
        (g.address || "").toLowerCase().includes(q) ||
        (g.namesList || []).some((n) => n.toLowerCase().includes(q))
      );
    });
  }, [customerIdGroups, modalSearch, modalBalanceFilter]);


  const activeCustomerGroup = useMemo(() => {
    if (!selectedCustomerId) return null;
    return customerIdGroups.find((g) => g.customerId === selectedCustomerId) || null;
  }, [customerIdGroups, selectedCustomerId]);

  const activeCustomerBills = useMemo(() => {
    if (!activeCustomerGroup || !activeCustomerGroup.bills) return [];
    return [...activeCustomerGroup.bills].sort((a, b) => {
      let diff = 0;
      if (a.bill_date && b.bill_date && a.bill_date !== b.bill_date) {
        diff = a.bill_date.localeCompare(b.bill_date);
      } else {
        const idA = Number(a.id) || 0;
        const idB = Number(b.id) || 0;
        diff = idA - idB;
      }
      return customerLedgerSort === "desc" ? -diff : diff;
    });
  }, [activeCustomerGroup, customerLedgerSort]);

  // Delete Customer by Customer ID (Moves to Recycle Bin)
  async function handleDeleteCustomer(cid, name) {
    if (
      !(await askConfirm(
        `Move Customer [${cid}] (${name}) and all their bills to Recycle Bin?`,
        true
      ))
    ) {
      return;
    }
    try {
      setBusy(true);
      const res = await fetch(`/api/bill-entry?customer_id=${encodeURIComponent(cid)}`, {
        method: "DELETE",
      });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error || "Failed to delete customer", "error");
        return;
      }
      if (selectedCustomerId === cid) {
        setSelectedCustomerId(null);
      }
      setSuccessMsg(`Customer [${cid}] and their bills moved to Recycle Bin.`);
      await loadData();
    } catch (e) {
      showToast("Failed to delete customer: " + e.message, "error");
    } finally {
      setBusy(false);
    }
  }

  // Logout
  async function handleLogout() {
    try {
      sessionStorage.removeItem("cew_session_active");
      sessionStorage.removeItem("cew_last_active");
    } catch {}
    try {
      await fetch("/api/auth/logout", { method: "DELETE" });
    } catch {}
    router.replace("/");
    router.refresh();
  }

  // Stats — exclude opening balance & cancelled entries from financial totals
  const realBills = bills.filter((b) => !b.is_opening_balance && b.status !== "cancelled");
  const totalBillsCount = realBills.length;
  const sumTotalBills = realBills.reduce((s, b) => s + (Number(b.total_bill) || 0), 0);
  const sumTotalPaid = bills
    .filter((b) => !b.is_opening_balance)
    .reduce((s, b) => {
      if (b.status === "cancelled") {
        return s + (b.cancel_refund_mode === "keep_advance" ? (Number(b.client_payment) || 0) : 0);
      }
      return s + (Number(b.client_payment) || 0);
    }, 0);
  const sumTotalDue = Math.round(
    bills
      .filter((b) => !b.is_opening_balance)
      .reduce((s, b) => s + computeEffectiveBillValues(b).net, 0) * 100
  ) / 100;

  // Dedicated calculations for Top KPI Cards (filtered strictly by kpiRange)
  const { kpiTotalInvoices, kpiTotalBilled, kpiTotalCollected } = useMemo(() => {
    let count = 0;
    let totalBilled = 0;
    let totalCollected = 0;

    bills.forEach((b) => {
      if (b.is_opening_balance) return; // exclude opening balance / prev due entries
      const d = b.bill_date ? String(b.bill_date).slice(0, 10) : "";
      if (kpiMode !== "all" && (d < kpiRange.from || d > kpiRange.to)) return;

      if (b.status === "cancelled") {
        if (b.cancel_refund_mode === "keep_advance") {
          totalCollected += Number(b.client_payment || 0);
        }
        return;
      }

      count += 1;
      totalBilled += Number(b.total_bill || 0);
      totalCollected += Number(b.client_payment || 0);
    });

    return {
      kpiTotalInvoices: count,
      kpiTotalBilled: totalBilled,
      kpiTotalCollected: totalCollected,
    };
  }, [bills, kpiMode, kpiRange]);

  // Current Week Range (Auto-selected based on today's date, Saturday to Friday)
  const currentWeekRange = useMemo(() => {
    const now = new Date();
    const day = now.getDay(); // 0 is Sun, 6 is Sat
    // In Bangladesh, work week starts Saturday:
    const daysSinceSat = (day + 1) % 7;
    const start = new Date(now);
    start.setDate(now.getDate() - daysSinceSat);

    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    const p = (n) => String(n).padStart(2, "0");
    const sStr = `${start.getFullYear()}-${p(start.getMonth() + 1)}-${p(start.getDate())}`;
    const eStr = `${end.getFullYear()}-${p(end.getMonth() + 1)}-${p(end.getDate())}`;

    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const label = `${start.getDate()} ${monthNames[start.getMonth()]} - ${end.getDate()} ${monthNames[end.getMonth()]}`;

    return { startStr: sStr, endStr: eStr, label };
  }, []);

  // Available Years list from data + current years
  const availableYears = useMemo(() => {
    const yearsSet = new Set([
      new Date().getFullYear() - 2,
      new Date().getFullYear() - 1,
      new Date().getFullYear(),
      new Date().getFullYear() + 1,
    ]);
    bills.forEach((b) => {
      if (b.bill_date) {
        const y = parseInt(b.bill_date.split("-")[0], 10);
        if (!isNaN(y)) yearsSet.add(y);
      }
    });
    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [bills]);

  // Bills filtered by duration (All / Day / Week / Month / Year)
  const durationFilteredBills = useMemo(() => {
    return billsWithBalance.filter((b) => {
      if (durationMode === "all") return true;
      const d = b.bill_date ? String(b.bill_date).slice(0, 10) : "";
      if (!d) return false;
      return d >= tableRange.from && d <= tableRange.to;
    });
  }, [billsWithBalance, durationMode, tableRange]);

  // Target pool of bills according to duration
  const targetBillsPool = useMemo(() => {
    return durationMode === "all" ? billsWithBalance : durationFilteredBills;
  }, [durationMode, billsWithBalance, durationFilteredBills]);

  // Unique latest bills for each customer (represents current status of each customer)
  const latestCustomerBills = useMemo(() => {
    return targetBillsPool.filter((b) => b.isLatestBillForCustomer);
  }, [targetBillsPool]);

  // Due, Advance & Settled Customer Counts based on each customer's LATEST bill status
  const dueBillsCount = useMemo(
    () => latestCustomerBills.filter((b) => Number(b.customerFinalBalance) >= 0.005).length,
    [latestCustomerBills]
  );
  const advanceBillsCount = useMemo(
    () => latestCustomerBills.filter((b) => Number(b.customerFinalBalance) <= -0.005).length,
    [latestCustomerBills]
  );
  const paidBillsCount = useMemo(
    () => latestCustomerBills.filter((b) => Math.abs(Number(b.customerFinalBalance)) < 0.005).length,
    [latestCustomerBills]
  );
  const cancelledBillsCount = useMemo(
    () => targetBillsPool.filter((b) => b.status === "cancelled").length,
    [targetBillsPool]
  );

  const dueCustomersCount = useMemo(
    () => customerIdGroups.filter((g) => (Number(g.netDue) || 0) >= 0.005).length,
    [customerIdGroups]
  );
  const advanceCustomersCount = useMemo(
    () => customerIdGroups.filter((g) => (Number(g.netDue) || 0) <= -0.005).length,
    [customerIdGroups]
  );



  // Filtered Bills:
  // - If 'due': show ONLY the latest bill for customers who currently owe money (net balance >= 0.005)
  // - If 'advance': show ONLY the latest bill for customers who currently have advance payment (net balance <= -0.005)
  // - If 'paid': show ONLY the latest bill for customers who are fully settled (Math.abs(net balance) < 0.005)
  // - If 'all': show all invoices according to duration and search query
  const filteredBills = useMemo(() => {
    let list = [];

    if (balanceFilter === "due") {
      list = latestCustomerBills.filter((b) => Number(b.customerFinalBalance) >= 0.005);
    } else if (balanceFilter === "advance") {
      list = latestCustomerBills.filter((b) => Number(b.customerFinalBalance) <= -0.005);
    } else if (balanceFilter === "paid") {
      list = latestCustomerBills.filter((b) => Math.abs(Number(b.customerFinalBalance)) < 0.005);
    } else if (balanceFilter === "cancelled") {
      list = durationFilteredBills.filter((b) => b.status === "cancelled");
    } else {
      list = durationFilteredBills;
    }

    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(
      (b) =>
        (b.customer_name || "").toLowerCase().includes(q) ||
        (b.customer_mobile || "").toLowerCase().includes(q) ||
        (b.customer_id || "").toLowerCase().includes(q) ||
        (b.bill_no || "").toLowerCase().includes(q)
    );
  }, [balanceFilter, latestCustomerBills, durationFilteredBills, search]);

  // Dynamic column totals for filtered bills table (adapts to any filter, duration, or search)
  const filteredTableTotals = useMemo(() => {
    let totalBill = 0;
    let totalInvoicePayment = 0;
    let totalClientPayment = 0;
    let totalDueThisBill = 0;
    let totalAdvanceThisBill = 0;
    let totalDueReceived = 0;

    // Track unique customer latest balances within this filtered set
    const customerLatestBillMap = new Map();

    filteredBills.forEach((b) => {
      const tb = b.status === "cancelled" ? 0 : Number(b.total_bill || 0);
      const cp = b.status === "cancelled"
        ? (b.cancel_refund_mode === "keep_advance" ? Number(b.client_payment || 0) : 0)
        : Number(b.client_payment || 0);
      const dtb = Number(b.dueThisBill || 0);
      const atb = Number(b.advanceThisBill || 0);
      const dr = Number(b.dueReceived || 0);
      const invPay = Math.max(0, cp - dr - atb);

      totalBill += tb;
      totalInvoicePayment += invPay;
      totalClientPayment += cp;
      totalDueThisBill += dtb;
      totalAdvanceThisBill += atb;
      totalDueReceived += dr;

      const custKey = b.customer_id || (b.customer_mobile ? `M-${b.customer_mobile}` : `GUEST-${b.id}`);
      const existing = customerLatestBillMap.get(custKey);
      if (!existing) {
        customerLatestBillMap.set(custKey, b);
      } else {
        const bDate = b.bill_date || "";
        const exDate = existing.bill_date || "";
        if (bDate > exDate || (bDate === exDate && (Number(b.id) || 0) > (Number(existing.id) || 0))) {
          customerLatestBillMap.set(custKey, b);
        }
      }
    });

    let totalDueBalance = 0;
    let totalAdvBalance = 0;
    customerLatestBillMap.forEach((latestBill) => {
      const rBal = latestBill.runningBalance !== undefined ? Number(latestBill.runningBalance) : Number(latestBill.due_advance || 0);
      if (rBal >= 0.005) totalDueBalance += rBal;
      else if (rBal <= -0.005) totalAdvBalance += Math.abs(rBal);
    });

    return {
      totalBill: Math.round(totalBill * 100) / 100,
      totalInvoicePayment: Math.round(totalInvoicePayment * 100) / 100,
      totalClientPayment: Math.round(totalClientPayment * 100) / 100,
      totalDueThisBill: Math.round(totalDueThisBill * 100) / 100,
      totalAdvanceThisBill: Math.round(totalAdvanceThisBill * 100) / 100,
      totalDueReceived: Math.round(totalDueReceived * 100) / 100,
      totalDueBalance: Math.round(totalDueBalance * 100) / 100,
      totalAdvBalance: Math.round(totalAdvBalance * 100) / 100,
      count: filteredBills.length,
    };
  }, [filteredBills]);


  // Open Language Modal for Invoices Excel / PDF Export
  function openExcelLanguageModal(mode = "auto", customerGroup = null, format = "xlsx") {
    setShowExcelMenu(false);
    const fmtLabel = format === "pdf" ? "PDF" : "Excel";
    let title = `Download ${fmtLabel} Report`;
    if (customerGroup) {
      title = `Customer Statement ${fmtLabel} (${customerGroup.displayName})`;
    } else if (mode === "due") {
      title = `Due Accounts ${fmtLabel} Report`;
    } else if (mode === "advance") {
      title = `Advance Accounts ${fmtLabel} Report`;
    } else if (mode === "all") {
      title = `All Invoices Master ${fmtLabel} Report`;
    } else {
      title = `Filtered Invoices ${fmtLabel} Report`;
    }

    setExcelLangModal({
      isOpen: true,
      mode,
      customerGroup,
      format,
      title,
    });
  }

  // Export to Excel or PDF Function (Supports 'en' and 'bn')
  async function executeExportExcel(mode = "auto", lang = "en", format = "xlsx") {
    try {
      if (lang === "bn") {
        setTranslatingExcel(true);
        setTranslatingProgress(5);
      }

      const isFilterActive =
        balanceFilter !== "all" || durationMode !== "all" || Boolean(search.trim());
      const effectiveMode = mode === "auto" ? (isFilterActive ? "filtered" : "all") : mode;

      const wb = XLSX.utils.book_new();

      // Period text
      const isBn = lang === "bn";
      let periodInfo =
        durationMode !== "all"
          ? (isBn ? translatePeriodLabel(tableRange.label) : tableRange.label)
          : (isBn ? "সর্বকালীন (সব সময়ের)" : "All Time");

      // Helper to format invoices sheet rows
      const getInvoicesSheetRows = (billList, sheetTitle) => {
        const rows = [
          [isBn ? "চৌধুরী ইঞ্জিনিয়ারিং ওয়ার্কস" : "CHOWDHURY ENGINEERING WORKS"],
          [sheetTitle],
          [
            isBn
              ? `তৈরির তারিখ: ${toBengaliDigits(today())} | সময়কাল: ${periodInfo} | মোট রেকর্ড: ${toBengaliDigits(billList.length)}`
              : `Generated Date: ${today()} | Period: ${periodInfo} | Total Records: ${billList.length}`,
          ],
          [],
          isBn
            ? [
                "ক্রমিক",
                "তারিখ",
                "চালান নং",
                "গ্রাহকের নাম",
                "কাস্টমার আইডি ও মোবাইল",
                "আইটেম সংখ্যা",
                "মোট বিল (টাকা)",
                "পরিশোধ (টাকা)",
                "বাকি (টাকা)",
                "অগ্রিম (টাকা)",
                "বাকি আদায় (টাকা)",
                "অবশিষ্ট ব্যালেন্স (টাকা)",
                "মন্তব্য / বিবরণ",
              ]
            : [
                "SL",
                "Date",
                "Bill No",
                "Customer Name",
                "Customer ID & Mobile",
                "Items Count",
                "Total Bill (BDT)",
                "Payment (BDT)",
                "Due (BDT)",
                "Advance (BDT)",
                "Due Recieved (BDT)",
                "Remaining Balance (BDT)",
                "Remarks / Note",
              ],
        ];

        let tBill = 0;
        let tPaid = 0;
        let tDue = 0;
        let tAdv = 0;
        let tDueRec = 0;

        const balanceMap = new Map((billsWithBalance || []).map((b) => [b.id, b]));

        billList.forEach((bRaw, i) => {
          const b = balanceMap.get(bRaw.id) || bRaw;
          const totalBill = Number(b.total_bill || 0);
          const payment = Number(b.client_payment || 0);

          let dueVal = Number(b.dueThisBill || 0);
          let advVal = Number(b.advanceThisBill || 0);
          let dueRecVal = Number(b.dueReceived || 0);

          // Fallback if not already populated on bill
          if (b.dueThisBill === undefined && b.advanceThisBill === undefined) {
            const diff = Math.round((totalBill - payment) * 100) / 100;
            if (diff >= 0.005) dueVal = diff;
            else if (diff <= -0.005) advVal = Math.abs(diff);
          }

          const invoicePayment = Math.max(0, payment - dueRecVal - advVal);
          const runBal = b.runningBalance !== undefined ? Number(b.runningBalance) : Number(b.due_advance) || 0;
          const itCount = Array.isArray(b.items) ? b.items.length : 0;
          const cidMobile = [
            b.customer_id,
            isBn ? toBengaliDigits(b.customer_mobile) : b.customer_mobile,
          ].filter(Boolean).join(" | ") || "-";

          tBill += totalBill;
          tPaid += invoicePayment;
          tDue += dueVal;
          tAdv += advVal;
          tDueRec += dueRecVal;

          const remBalVal = isBn
            ? toBengaliCurrency(runBal)
            : Math.round(runBal * 100) / 100;

          rows.push([
            isBn ? toBengaliDigits(i + 1) : i + 1,
            isBn ? toBengaliDigits(b.bill_date) : (b.bill_date || "-"),
            isBn ? toBengaliDigits(b.bill_no) : (b.bill_no || "-"),
            b.customer_name || "-",
            cidMobile,
            isBn ? toBengaliDigits(itCount) : itCount,
            isBn ? toBengaliCurrency(totalBill) : totalBill,
            isBn ? toBengaliCurrency(invoicePayment) : invoicePayment,
            isBn ? toBengaliCurrency(dueVal) : dueVal,
            isBn ? toBengaliCurrency(advVal) : advVal,
            isBn ? toBengaliCurrency(dueRecVal) : dueRecVal,
            remBalVal,
            b.note || "",
          ]);
        });

        rows.push([]);
        rows.push([
          isBn ? "সর্বমোট" : "TOTAL",
          "",
          "",
          "",
          "",
          "",
          isBn ? toBengaliCurrency(tBill) : tBill,
          isBn ? toBengaliCurrency(tPaid) : tPaid,
          isBn ? toBengaliCurrency(tDue) : tDue,
          isBn ? toBengaliCurrency(tAdv) : tAdv,
          isBn ? toBengaliCurrency(tDueRec) : tDueRec,
          "",
          "",
        ]);

        return rows;
      };

      // Helper to format customer summary sheet rows
      const getCustomersSummarySheetRows = (targetGroups, sheetTitle) => {
        const rows = [
          [isBn ? "চৌধুরী ইঞ্জিনিয়ারিং ওয়ার্কস" : "CHOWDHURY ENGINEERING WORKS"],
          [sheetTitle],
          [
            isBn
              ? `তৈরির তারিখ: ${toBengaliDigits(today())} | সময়কাল: ${periodInfo}`
              : `Generated Date: ${today()} | Period: ${periodInfo}`,
          ],
          [],
          isBn
            ? [
                "ক্রমিক",
                "কাস্টমার আইডি",
                "গ্রাহকের নাম",
                "মোবাইল নম্বর",
                "ঠিকানা",
                "চালানের সংখ্যা",
                "মোট বিল (টাকা)",
                "মোট পরিশোধ (টাকা)",
                "নীট ব্যালেন্স (টাকা)",
                "ব্যালেন্স স্ট্যাটাস",
              ]
            : [
                "SL",
                "Customer ID",
                "Customer Name",
                "Mobile No",
                "Address",
                "Invoices Count",
                "Total Billed (BDT)",
                "Total Paid (BDT)",
                "Net Balance (BDT)",
                "Balance Status",
              ],
        ];

        let sl = 1;
        let sumBilled = 0;
        let sumPaid = 0;
        let sumNet = 0;

        targetGroups.forEach((g) => {
          const net = Number(g.netDue) || 0;
          const status = isBn
            ? net > 0
              ? "বাকি"
              : net < 0
              ? "অগ্রিম"
              : "পরিশোধ"
            : net > 0
            ? "DUE"
            : net < 0
            ? "ADVANCE"
            : "SETTLED";

          rows.push([
            isBn ? toBengaliDigits(sl++) : sl++,
            g.customerId || "-",
            g.displayName || "-",
            isBn ? toBengaliDigits(g.mobile) : (g.mobile || "-"),
            g.address || "-",
            isBn ? toBengaliDigits(g.bills.length) : g.bills.length,
            isBn ? toBengaliCurrency(g.totalBilled) : Number(g.totalBilled || 0),
            isBn ? toBengaliCurrency(g.totalPaid) : Number(g.totalPaid || 0),
            isBn ? toBengaliCurrency(Math.abs(net)) : Number(Math.abs(net)),
            status,
          ]);
          sumBilled += Number(g.totalBilled || 0);
          sumPaid += Number(g.totalPaid || 0);
          sumNet += net;
        });

        rows.push([]);
        rows.push([
          isBn ? "সর্বমোট" : "TOTAL",
          "",
          "",
          "",
          "",
          "",
          isBn ? toBengaliCurrency(sumBilled) : sumBilled,
          isBn ? toBengaliCurrency(sumPaid) : sumPaid,
          isBn ? toBengaliCurrency(Math.abs(sumNet)) : Math.abs(sumNet),
          isBn
            ? sumNet > 0
              ? "মোট বাকি"
              : sumNet < 0
              ? "মোট অগ্রিম"
              : "পরিশোধ"
            : sumNet > 0
            ? "NET DUE"
            : sumNet < 0
            ? "NET ADVANCE"
            : "SETTLED",
        ]);

        return rows;
      };

      const setCols = (ws, isSummary = false) => {
        if (isSummary) {
          ws["!cols"] = [
            { wch: 8 },
            { wch: 22 },
            { wch: 26 },
            { wch: 18 },
            { wch: 26 },
            { wch: 16 },
            { wch: 20 },
            { wch: 20 },
            { wch: 20 },
            { wch: 18 },
          ];
        } else {
          ws["!cols"] = [
            { wch: 8 },
            { wch: 16 },
            { wch: 16 },
            { wch: 24 },
            { wch: 28 },
            { wch: 14 },
            { wch: 18 },
            { wch: 18 },
            { wch: 16 },
            { wch: 16 },
            { wch: 20 },
            { wch: 22 },
            { wch: 30 },
          ];
        }
        applyExcelStyles(ws, isBn);
      };

      if (effectiveMode === "filtered") {
        const filteredCids = new Set(filteredBills.map((b) => b.customer_id).filter(Boolean));
        const filteredGroups = customerIdGroups.filter((g) => filteredCids.has(g.customerId));

        let titleTag = "FILTERED INVOICES";
        if (balanceFilter === "due") titleTag = "OUTSTANDING DUE INVOICES";
        else if (balanceFilter === "advance") titleTag = "ADVANCE PAYMENT INVOICES";
        else if (balanceFilter === "paid") titleTag = "PAID INVOICES";

        let invRows = getInvoicesSheetRows(filteredBills, titleTag);
        let summaryRows = filteredGroups.length > 0 ? getCustomersSummarySheetRows(filteredGroups, "CUSTOMER BALANCES SUMMARY") : null;

        if (lang === "bn") {
          invRows = await batchTranslateTable(invRows, (p) => setTranslatingProgress(Math.round(p * 0.6)));
          if (summaryRows) {
            summaryRows = await batchTranslateTable(summaryRows, (p) => setTranslatingProgress(60 + Math.round(p * 0.38)));
          }
        }

        const wsInv = XLSX.utils.aoa_to_sheet(invRows);
        setCols(wsInv, false);
        XLSX.utils.book_append_sheet(wb, wsInv, lang === "bn" ? "ইনভয়েস তালিকা" : "Invoices");

        if (summaryRows) {
          const wsSum = XLSX.utils.aoa_to_sheet(summaryRows);
          setCols(wsSum, true);
          XLSX.utils.book_append_sheet(wb, wsSum, lang === "bn" ? "গ্রাহক ব্যালেন্স" : "Customer Summary");
        }

        const tag =
          balanceFilter !== "all"
            ? balanceFilter.charAt(0).toUpperCase() + balanceFilter.slice(1)
            : durationMode !== "all"
            ? durationMode.charAt(0).toUpperCase() + durationMode.slice(1)
            : "Filtered";
        const langTag = lang === "bn" ? "_Bangla" : "";
        if (format === "pdf") {
          const sheets = [aoaToPdfSheet(invRows, lang === "bn" ? "চালানসমূহ" : "Invoices", [6, 7, 8, 10, 11], [4, 5, 9, 12])];
          if (summaryRows) sheets.push(aoaToPdfSheet(summaryRows, lang === "bn" ? "গ্রাহক ব্যালেন্স" : "Customer Summary", [5, 6, 7, 8], [1, 4]));
          setTranslatingExcel(false);
          setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
          await new Promise((r) => setTimeout(r, 30));
          await exportReportToPdf({
            title: lang === "bn" ? "বিক্রয় চালান রিপোর্ট" : "CEW Sales Invoices Report",
            subtitle: periodInfo,
            filename: `CEW_${tag}_Invoices_${ymd(today())}${langTag}.pdf`,
            sheets,
            lang,
          });
        } else {
          setTranslatingExcel(false);
          setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
          await new Promise((r) => setTimeout(r, 30));
          XLSX.writeFile(wb, `CEW_${tag}_Invoices_${ymd(today())}${langTag}.xlsx`);
        }
      } else if (effectiveMode === "due") {
        const dueBills = durationFilteredBills.filter((b) => b.status !== "cancelled" && (Number(b.effectiveDueAdvance ?? b.due_advance) || 0) >= 0.005);
        const dueGroups = customerIdGroups.filter((g) => (Number(g.netDue) || 0) >= 0.005);

        let invRows = getInvoicesSheetRows(dueBills, "OUTSTANDING DUE INVOICES");
        let sumRows = getCustomersSummarySheetRows(dueGroups, "DUE CUSTOMERS SUMMARY");

        if (lang === "bn") {
          invRows = await batchTranslateTable(invRows, (p) => setTranslatingProgress(Math.round(p * 0.5)));
          sumRows = await batchTranslateTable(sumRows, (p) => setTranslatingProgress(50 + Math.round(p * 0.48)));
        }

        const wsInv = XLSX.utils.aoa_to_sheet(invRows);
        setCols(wsInv, false);
        XLSX.utils.book_append_sheet(wb, wsInv, lang === "bn" ? "বাকি চালান" : "Due Invoices");

        const wsSum = XLSX.utils.aoa_to_sheet(sumRows);
        setCols(wsSum, true);
        XLSX.utils.book_append_sheet(wb, wsSum, lang === "bn" ? "বাকি গ্রাহক" : "Due Customers");

        const langTag = lang === "bn" ? "_Bangla" : "";
        if (format === "pdf") {
          setTranslatingExcel(false);
          setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
          await new Promise((r) => setTimeout(r, 30));
          await exportReportToPdf({
            title: lang === "bn" ? "বাকি চালান রিপোর্ট" : "CEW Outstanding Due Invoices",
            subtitle: periodInfo,
            filename: `CEW_Due_Invoices_${ymd(today())}${langTag}.pdf`,
            sheets: [
              aoaToPdfSheet(invRows, lang === "bn" ? "বাকি চালান" : "Due Invoices", [6, 7, 8, 10, 11], [4, 5, 9, 12]),
              aoaToPdfSheet(sumRows, lang === "bn" ? "বাকি গ্রাহক" : "Due Customers", [5, 6, 7, 8], [1, 4]),
            ],
            lang,
          });
        } else {
          setTranslatingExcel(false);
          setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
          await new Promise((r) => setTimeout(r, 30));
          XLSX.writeFile(wb, `CEW_Due_Invoices_${ymd(today())}${langTag}.xlsx`);
        }
      } else if (effectiveMode === "advance") {
        const advBills = durationFilteredBills.filter((b) => b.status !== "cancelled" && (Number(b.effectiveDueAdvance ?? b.due_advance) || 0) <= -0.005);
        const advGroups = customerIdGroups.filter((g) => (Number(g.netDue) || 0) <= -0.005);

        let invRows = getInvoicesSheetRows(advBills, "ADVANCE PAYMENT INVOICES");
        let sumRows = getCustomersSummarySheetRows(advGroups, "ADVANCE CUSTOMERS SUMMARY");

        if (lang === "bn") {
          invRows = await batchTranslateTable(invRows, (p) => setTranslatingProgress(Math.round(p * 0.5)));
          sumRows = await batchTranslateTable(sumRows, (p) => setTranslatingProgress(50 + Math.round(p * 0.48)));
        }

        const wsInv = XLSX.utils.aoa_to_sheet(invRows);
        setCols(wsInv, false);
        XLSX.utils.book_append_sheet(wb, wsInv, lang === "bn" ? "অগ্রিম চালান" : "Adv Invoices");

        const wsSum = XLSX.utils.aoa_to_sheet(sumRows);
        setCols(wsSum, true);
        XLSX.utils.book_append_sheet(wb, wsSum, lang === "bn" ? "অগ্রিম গ্রাহক" : "Adv Customers");

        const langTag = lang === "bn" ? "_Bangla" : "";
        if (format === "pdf") {
          setTranslatingExcel(false);
          setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
          await new Promise((r) => setTimeout(r, 30));
          await exportReportToPdf({
            title: lang === "bn" ? "অগ্রিম চালান রিপোর্ট" : "CEW Advance Payment Invoices",
            subtitle: periodInfo,
            filename: `CEW_Advance_Invoices_${ymd(today())}${langTag}.pdf`,
            sheets: [
              aoaToPdfSheet(invRows, lang === "bn" ? "অগ্রিম চালান" : "Adv Invoices", [6, 7, 8, 10, 11], [4, 5, 9, 12]),
              aoaToPdfSheet(sumRows, lang === "bn" ? "অগ্রিম গ্রাহক" : "Adv Customers", [5, 6, 7, 8], [1, 4]),
            ],
            lang,
          });
        } else {
          setTranslatingExcel(false);
          setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
          await new Promise((r) => setTimeout(r, 30));
          XLSX.writeFile(wb, `CEW_Advance_Invoices_${ymd(today())}${langTag}.xlsx`);
        }
      } else {
        // Mode "all" (Master Report) - 2 sheets: Customer Balances & All Invoices
        let sumRows = getCustomersSummarySheetRows(customerIdGroups, "ALL CUSTOMER BALANCES SUMMARY");
        let allRows = getInvoicesSheetRows(billsWithBalance, "ALL RECORDED INVOICES");

        if (lang === "bn") {
          sumRows = await batchTranslateTable(sumRows, (p) => setTranslatingProgress(Math.round(p * 0.45)));
          allRows = await batchTranslateTable(allRows, (p) => setTranslatingProgress(45 + Math.round(p * 0.5)));
        }

        const wsSum = XLSX.utils.aoa_to_sheet(sumRows);
        setCols(wsSum, true);
        XLSX.utils.book_append_sheet(wb, wsSum, lang === "bn" ? "গ্রাহক ব্যালেন্স" : "Customer Balances");

        const wsAll = XLSX.utils.aoa_to_sheet(allRows);
        setCols(wsAll, false);
        XLSX.utils.book_append_sheet(wb, wsAll, lang === "bn" ? "সকল চালান" : "All Invoices");

        const langTag = lang === "bn" ? "_Bangla" : "";
        if (format === "pdf") {
          setTranslatingExcel(false);
          setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
          await new Promise((r) => setTimeout(r, 30));
          await exportReportToPdf({
            title: lang === "bn" ? "সকল বিক্রয় চালান মাস্টার রিপোর্ট" : "CEW All Invoices Master Report",
            subtitle: periodInfo,
            filename: `CEW_All_Invoices_Master_${ymd(today())}${langTag}.pdf`,
            sheets: [
              aoaToPdfSheet(allRows, lang === "bn" ? "সকল চালান" : "All Invoices", [6, 7, 8, 10, 11], [4, 5, 9, 12]),
              aoaToPdfSheet(sumRows, lang === "bn" ? "গ্রাহক ব্যালেন্স" : "Customer Balances", [5, 6, 7, 8], [1, 4]),
            ],
            lang,
          });
        } else {
          setTranslatingExcel(false);
          setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
          await new Promise((r) => setTimeout(r, 30));
          XLSX.writeFile(wb, `CEW_All_Invoices_Master_${ymd(today())}${langTag}.xlsx`);
        }
      }
    } catch (err) {
      console.error("Export failed:", err);
      showToast("Failed to export report: " + err.message, "error");
    } finally {
      setShowExcelMenu(false);
      setTranslatingExcel(false);
      setTranslatingProgress(0);
      setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
    }
  }

  // Trigger Customer Detailed Excel / PDF Export Modal
  function handleExportCustomerDetailedExcel(group, format = "xlsx") {
    if (!group) return;
    openExcelLanguageModal("customer", group, format);
  }

  // Export Single Customer Complete Detailed Statement & Items to Excel (.xlsx) or PDF (.pdf); Supports 'en' and 'bn'
  async function executeExportCustomerDetailedExcel(group, lang = "en", format = "xlsx") {
    if (!group) return;
    try {
      const isBn = lang === "bn";
      if (isBn) {
        setTranslatingExcel(true);
        setTranslatingProgress(5);
      }

      const wb = XLSX.utils.book_new();

      // Sort chronological (oldest bill to latest bill) for progressive ledger
      const chronologicalBills = [...(group.bills || [])].sort((a, b) => {
        if (a.bill_date && b.bill_date && a.bill_date !== b.bill_date) {
          return a.bill_date.localeCompare(b.bill_date);
        }
        const idA = Number(a.id) || 0;
        const idB = Number(b.id) || 0;
        return idA - idB;
      });

      const netStatusText =
        group.netDue > 0
          ? (isBn ? `বাকি: ${toBengaliCurrency(group.netDue)} টাকা` : `DUE (BDT ${fmt(group.netDue)})`)
          : group.netDue < 0
          ? (isBn ? `অগ্রিম: ${toBengaliCurrency(Math.abs(group.netDue))} টাকা` : `ADVANCE (BDT ${fmt(Math.abs(group.netDue))})`)
          : (isBn ? "পরিশোধিত (০)" : "FULLY SETTLED (0)");

      /* SHEET 1: DETAILED ITEMS & ORDERS STATEMENT */
      let itemRows = [
        [isBn ? "চৌধুরী ইঞ্জিনিয়ারিং ওয়ার্কস" : "CHOWDHURY ENGINEERING WORKS"],
        [isBn ? "গ্রাহকের বিস্তারিত চালান ও পণ্যের খতিয়ান" : "CUSTOMER DETAILED ORDER & ITEM STATEMENT"],
        [
          isBn
            ? `তৈরির তারিখ: ${toBengaliDigits(today())}`
            : `Generated Date: ${today()} | Time: ${new Date().toLocaleTimeString()}`,
        ],
        [],
        [isBn ? "গ্রাহকের প্রোফাইল" : "CUSTOMER PROFILE", ""],
        [
          isBn ? "কাস্টমার আইডি:" : "Customer ID:",
          group.customerId || "-", // Keep customer id in English as requested
          "",
          isBn ? "মোট চালানের সংখ্যা:" : "Total Invoices:",
          isBn ? toBengaliDigits(chronologicalBills.length) : chronologicalBills.length,
        ],
        [
          isBn ? "গ্রাহকের নাম:" : "Customer Name:",
          group.displayName || "-",
          "",
          isBn ? "মোট বিল (টাকা):" : "Total Billed (BDT):",
          isBn ? toBengaliCurrency(group.totalBilled) : Number(group.totalBilled || 0),
        ],
        [
          isBn ? "মোবাইল নম্বর:" : "Mobile Number:",
          isBn ? toBengaliDigits(group.mobile) : (group.mobile || "-"),
          "",
          isBn ? "মোট পরিশোধ (টাকা):" : "Total Paid (BDT):",
          isBn ? toBengaliCurrency(group.totalPaid) : Number(group.totalPaid || 0),
        ],
        [
          isBn ? "ঠিকানা:" : "Address:",
          group.address || "-",
          "",
          isBn ? "বর্তমান ব্যালেন্স স্ট্যাটাস:" : "Net Outstanding Status:",
          netStatusText,
        ],
        [],
        isBn
          ? [
              "ক্রমিক",
              "চালানের তারিখ",
              "চালান নং",
              "আইটেম ক্রম",
              "পণ্যের বিবরণ",
              "ওজন (কেজি)",
              "পরিমাণ",
              "দর / রেট (টাকা)",
              "মোট মূল্য (টাকা)",
              "লেবার চার্জ (টাকা)",
              "পরিবহন খরচ (টাকা)",
              "ছাড় (টাকা)",
              "মোট বিল (টাকা)",
              "পরিশোধ (টাকা)",
              "বিলের বাকি/অগ্রিম (টাকা)",
              "চলতি ব্যালেন্স (টাকা)",
              "মন্তব্য / বিবরণ",
            ]
          : [
              "SL",
              "Bill Date",
              "Bill No",
              "Item #",
              "Item Description",
              "Weight (KG)",
              "Quantity",
              "Unit Rate (BDT)",
              "Item Subtotal (BDT)",
              "Labour (BDT)",
              "Transport (BDT)",
              "Discount (BDT)",
              "Bill Total (BDT)",
              "Client Paid (BDT)",
              "Bill Net Due/Adv (BDT)",
              "Running Balance (BDT)",
              "Remarks / Note",
            ],
      ];

      let itemSl = 1;
      let totalItemWeight = 0;
      let totalItemSubtotal = 0;
      let sumLabour = 0;
      let sumTransport = 0;
      let sumDiscount = 0;
      let sumBillTotal = 0;
      let sumPaid = 0;

      chronologicalBills.forEach((b) => {
        const items = parseItems(b.items);
        const billTotalVal = Number(b.total_bill) || 0;
        const paidVal = Number(b.client_payment) || 0;
        const labourVal = Number(b.labour_charge) || 0;
        const transportVal = Number(b.transport_cost) || 0;
        const discountVal = Number(b.discount) || 0;
        const netVal = Number(b.due_advance) || 0;
        const runningVal = b.runningBalance !== undefined ? Number(b.runningBalance) : netVal;

        sumLabour += labourVal;
        sumTransport += transportVal;
        sumDiscount += discountVal;
        sumBillTotal += billTotalVal;
        sumPaid += paidVal;

        if (items.length === 0) {
          itemRows.push([
            isBn ? toBengaliDigits(itemSl++) : itemSl++,
            isBn ? toBengaliDigits(b.bill_date) : (b.bill_date || "-"),
            isBn ? toBengaliDigits(b.bill_no || b.id) : (b.bill_no || b.id || "-"),
            "-",
            isBn ? "(বিস্তারিত পণ্যের তালিকা নেই)" : "(No line-item breakdown)",
            "-",
            "-",
            "-",
            "-",
            isBn ? toBengaliCurrency(labourVal) : labourVal,
            isBn ? toBengaliCurrency(transportVal) : transportVal,
            isBn ? toBengaliCurrency(discountVal) : discountVal,
            isBn ? toBengaliCurrency(billTotalVal) : billTotalVal,
            isBn ? toBengaliCurrency(paidVal) : paidVal,
            isBn ? toBengaliCurrency(netVal) : netVal,
            isBn ? toBengaliCurrency(runningVal) : runningVal,
            b.note || "",
          ]);
        } else {
          items.forEach((it, idx) => {
            const wNum = parseFloat(it.weight);
            if (!isNaN(wNum)) totalItemWeight += wNum;
            const subNum = Number(it.subtotal) || 0;
            totalItemSubtotal += subNum;

            if (idx === 0) {
              itemRows.push([
                isBn ? toBengaliDigits(itemSl++) : itemSl++,
                isBn ? toBengaliDigits(b.bill_date) : (b.bill_date || "-"),
                isBn ? toBengaliDigits(b.bill_no || b.id) : (b.bill_no || b.id || "-"),
                isBn ? toBengaliDigits(idx + 1) : idx + 1,
                it.name || "Item",
                !isNaN(wNum)
                  ? (isBn ? toBengaliDigits(wNum) : wNum)
                  : (isBn ? toBengaliDigits(it.weight) : (it.weight || "-")),
                isBn ? toBengaliDigits(it.quantity) : (it.quantity || "-"),
                it.rate !== "" && it.rate !== null && !isNaN(Number(it.rate))
                  ? (isBn ? toBengaliCurrency(it.rate) : Number(it.rate))
                  : (isBn ? toBengaliDigits(it.rate) : (it.rate || "-")),
                isBn ? toBengaliCurrency(subNum) : subNum,
                isBn ? toBengaliCurrency(labourVal) : labourVal,
                isBn ? toBengaliCurrency(transportVal) : transportVal,
                isBn ? toBengaliCurrency(discountVal) : discountVal,
                isBn ? toBengaliCurrency(billTotalVal) : billTotalVal,
                isBn ? toBengaliCurrency(paidVal) : paidVal,
                isBn ? toBengaliCurrency(netVal) : netVal,
                isBn ? toBengaliCurrency(runningVal) : runningVal,
                b.note || "",
              ]);
            } else {
              itemRows.push([
                "",
                isBn ? toBengaliDigits(b.bill_date) : (b.bill_date || "-"),
                isBn ? toBengaliDigits(b.bill_no || b.id) : (b.bill_no || b.id || "-"),
                isBn ? toBengaliDigits(idx + 1) : idx + 1,
                it.name || "Item",
                !isNaN(wNum)
                  ? (isBn ? toBengaliDigits(wNum) : wNum)
                  : (isBn ? toBengaliDigits(it.weight) : (it.weight || "-")),
                isBn ? toBengaliDigits(it.quantity) : (it.quantity || "-"),
                it.rate !== "" && it.rate !== null && !isNaN(Number(it.rate))
                  ? (isBn ? toBengaliCurrency(it.rate) : Number(it.rate))
                  : (isBn ? toBengaliDigits(it.rate) : (it.rate || "-")),
                isBn ? toBengaliCurrency(subNum) : subNum,
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
              ]);
            }
          });
        }
      });

      // Bottom Totals Row for Sheet 1
      itemRows.push([]);
      const lastBill = chronologicalBills[chronologicalBills.length - 1];
      const finalRunningBalance =
        lastBill && lastBill.runningBalance !== undefined
          ? Number(lastBill.runningBalance)
          : Number(group.netDue || 0);

      itemRows.push([
        isBn ? "সর্বমোট" : "TOTAL",
        "",
        "",
        "",
        isBn ? "সারসংক্ষেপ" : "SUMMARY",
        totalItemWeight > 0 ? (isBn ? toBengaliDigits(totalItemWeight) : totalItemWeight) : "",
        "",
        "",
        isBn ? toBengaliCurrency(totalItemSubtotal) : totalItemSubtotal,
        isBn ? toBengaliCurrency(sumLabour) : sumLabour,
        isBn ? toBengaliCurrency(sumTransport) : sumTransport,
        isBn ? toBengaliCurrency(sumDiscount) : sumDiscount,
        isBn ? toBengaliCurrency(sumBillTotal) : sumBillTotal,
        isBn ? toBengaliCurrency(sumPaid) : sumPaid,
        isBn ? toBengaliCurrency(group.netDue || 0) : Number(group.netDue || 0),
        isBn ? toBengaliCurrency(finalRunningBalance) : finalRunningBalance,
        netStatusText,
      ]);

      /* SHEET 2: INVOICES & PAYMENT LEDGER (ONE ROW PER BILL) */
      let ledgerRows = [
        [isBn ? "চৌধুরী ইঞ্জিনিয়ারিং ওয়ার্কস" : "CHOWDHURY ENGINEERING WORKS"],
        [isBn ? "গ্রাহকের লেনদেন ও খতিয়ান হিসাব" : "CUSTOMER INVOICES & PAYMENT ACCOUNT LEDGER"],
        [
          isBn
            ? `গ্রাহক: ${group.displayName} (${group.customerId}) | মোবাইল: ${toBengaliDigits(group.mobile || "-")} | তারিখ: ${toBengaliDigits(today())}`
            : `Customer: ${group.displayName} (${group.customerId}) | Mobile: ${group.mobile || "-"} | Date: ${today()}`,
        ],
        [],
        isBn
          ? [
              "ক্রমিক",
              "চালানের তারিখ",
              "চালান নং",
              "পণ্যসমূহের বিবরণ",
              "লেবার চার্জ (টাকা)",
              "পরিবহন খরচ (টাকা)",
              "ছাড় (টাকা)",
              "মোট বিল (টাকা)",
              "পরিশোধ (টাকা)",
              "বিলের বাকি/অগ্রিম (টাকা)",
              "চলতি ব্যালেন্স (টাকা)",
              "স্ট্যাটাস",
              "মন্তব্য / বিবরণ",
            ]
          : [
              "SL",
              "Bill Date",
              "Bill No",
              "Items Breakdown Summary",
              "Labour (BDT)",
              "Transport (BDT)",
              "Discount (BDT)",
              "Total Bill (BDT)",
              "Payment (BDT)",
              "Bill Due / Adv (BDT)",
              "Running Balance (BDT)",
              "Status",
              "Remarks / Note",
            ],
      ];

      chronologicalBills.forEach((b, i) => {
        const items = parseItems(b.items);
        const itemSummaryText =
          items.length > 0
            ? items
                .map(
                  (it) =>
                    `${it.name || "Item"}${it.weight ? ` [${isBn ? toBengaliDigits(it.weight) : it.weight}kg]` : ""}${
                      it.quantity ? ` [${isBn ? toBengaliDigits(it.quantity) : it.quantity}pcs]` : ""
                    }${it.rate ? ` @${isBn ? toBengaliCurrency(it.rate) : it.rate}` : ""}`
                )
                .join("; ")
            : isBn
            ? "(বিস্তারিত পণ্য নেই)"
            : "(No line items)";

        const runBal =
          b.runningBalance !== undefined ? Number(b.runningBalance) : Number(b.due_advance) || 0;
        const bStatus = isBn
          ? runBal > 0
            ? "বাকি"
            : runBal < 0
            ? "অগ্রিম"
            : "পরিশোধ"
          : runBal > 0
          ? "DUE"
          : runBal < 0
          ? "ADVANCE"
          : "SETTLED";

        ledgerRows.push([
          isBn ? toBengaliDigits(i + 1) : i + 1,
          isBn ? toBengaliDigits(b.bill_date) : (b.bill_date || "-"),
          isBn ? toBengaliDigits(b.bill_no || b.id) : (b.bill_no || b.id || "-"),
          itemSummaryText,
          isBn ? toBengaliCurrency(b.labour_charge || 0) : Number(b.labour_charge || 0),
          isBn ? toBengaliCurrency(b.transport_cost || 0) : Number(b.transport_cost || 0),
          isBn ? toBengaliCurrency(b.discount || 0) : Number(b.discount || 0),
          isBn ? toBengaliCurrency(b.total_bill || 0) : Number(b.total_bill || 0),
          isBn ? toBengaliCurrency(b.client_payment || 0) : Number(b.client_payment || 0),
          isBn ? toBengaliCurrency(b.due_advance || 0) : Number(b.due_advance || 0),
          isBn ? toBengaliCurrency(runBal) : runBal,
          bStatus,
          b.note || "",
        ]);
      });

      ledgerRows.push([]);
      ledgerRows.push([
        isBn ? "সর্বমোট" : "TOTAL",
        "",
        "",
        isBn ? `${toBengaliDigits(chronologicalBills.length)} টি চালান সংরক্ষিত` : `${chronologicalBills.length} Invoices Recorded`,
        isBn ? toBengaliCurrency(sumLabour) : sumLabour,
        isBn ? toBengaliCurrency(sumTransport) : sumTransport,
        isBn ? toBengaliCurrency(sumDiscount) : sumDiscount,
        isBn ? toBengaliCurrency(sumBillTotal) : sumBillTotal,
        isBn ? toBengaliCurrency(sumPaid) : sumPaid,
        isBn ? toBengaliCurrency(group.netDue || 0) : Number(group.netDue || 0),
        isBn ? toBengaliCurrency(finalRunningBalance) : finalRunningBalance,
        netStatusText,
        "",
      ]);

      if (isBn) {
        itemRows = await batchTranslateTable(itemRows, (p) => setTranslatingProgress(Math.round(p * 0.55)));
        ledgerRows = await batchTranslateTable(ledgerRows, (p) => setTranslatingProgress(55 + Math.round(p * 0.43)));
      }

      const wsItems = XLSX.utils.aoa_to_sheet(itemRows);
      wsItems["!cols"] = [
        { wch: 8 },
        { wch: 15 },
        { wch: 14 },
        { wch: 10 },
        { wch: 30 },
        { wch: 14 },
        { wch: 12 },
        { wch: 16 },
        { wch: 18 },
        { wch: 14 },
        { wch: 14 },
        { wch: 14 },
        { wch: 18 },
        { wch: 18 },
        { wch: 18 },
        { wch: 18 },
        { wch: 28 },
      ];
      applyExcelStyles(wsItems, isBn);
      XLSX.utils.book_append_sheet(wb, wsItems, isBn ? "পণ্যের বিস্তারিত" : "Detailed Items Breakdown");

      const wsLedger = XLSX.utils.aoa_to_sheet(ledgerRows);
      wsLedger["!cols"] = [
        { wch: 8 },
        { wch: 15 },
        { wch: 14 },
        { wch: 40 },
        { wch: 16 },
        { wch: 16 },
        { wch: 14 },
        { wch: 18 },
        { wch: 18 },
        { wch: 18 },
        { wch: 18 },
        { wch: 14 },
        { wch: 28 },
      ];
      applyExcelStyles(wsLedger, isBn);
      XLSX.utils.book_append_sheet(wb, wsLedger, lang === "bn" ? "লেনদেন খতিয়ান" : "Invoices Ledger");

      // Save workbook or PDF to file
      const safeName = (group.displayName || "Customer").replace(/[^a-zA-Z0-9_-]/g, "_");
      const safeCid = (group.customerId || "CID").replace(/[^a-zA-Z0-9_-]/g, "_");
      const langTag = lang === "bn" ? "_Bangla" : "";
      if (format === "pdf") {
        setTranslatingExcel(false);
        setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
        await new Promise((r) => setTimeout(r, 30));
        await exportReportToPdf({
          title: lang === "bn" ? `গ্রাহক বিবরণী — ${group.displayName}` : `Customer Statement — ${group.displayName}`,
          subtitle: `ID: ${group.customerId || "—"} | Mobile: ${group.mobile || "—"}`,
          filename: `CEW_${safeCid}_${safeName}_Detailed_Statement_${ymd(today())}${langTag}.pdf`,
          sheets: [
            aoaToPdfSheet(ledgerRows, lang === "bn" ? "লেনদেন খতিয়ান" : "Invoices Ledger", [4, 5, 6, 7, 8, 9]),
            aoaToPdfSheet(itemRows, lang === "bn" ? "পণ্য বিবরণ" : "All Purchased Items", [4, 6, 7]),
          ],
          lang,
        });
      } else {
        setTranslatingExcel(false);
        setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
        await new Promise((r) => setTimeout(r, 30));
        XLSX.writeFile(wb, `CEW_${safeCid}_${safeName}_Detailed_Statement_${ymd(today())}${langTag}.xlsx`);
      }
    } catch (err) {
      console.error("Export customer detailed statement failed:", err);
      showToast("Failed to export detailed customer statement: " + err.message, "error");
    } finally {
      setTranslatingExcel(false);
      setTranslatingProgress(0);
      setExcelLangModal((prev) => ({ ...prev, isOpen: false }));
    }
  }

  return (
    <main className="be-wrapper">
      {/* Top Navbar Header */}
      <header className="be-header">
        <div className="be-brand">
          <div className="be-title-box">
            <h1>Sales</h1>
            <p>Customer Invoicing &amp; Ledger</p>
          </div>
        </div>

        <nav className="be-nav-actions">
          <TopPageNav active="sales" />

          {/* Customers Directory Button */}
          <button
            type="button"
            onClick={openCustomersDirectoryPage}
            className="be-nav-btn"
            style={{
              background: "#1e3a8a",
              color: "#ffffff",
              borderColor: "#1d4ed8",
              fontWeight: 700,
            }}
            title="View All Customers ID-wise"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            Customers Directory ({customerIdGroups.length})
          </button>

          <Link href="/" className="be-nav-btn" title="Open Home Dashboard">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12l9-9 9 9M5 10v10a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V10" />
            </svg>
            Home
          </Link>
        </nav>
      </header>


      {/* Top Filter Bar (Synchronized with Invoices Table) */}
      <div className="ex-kpi-filter-bar">
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span className="ex-kpi-filter-label">
            <BarChartIcon size={15} style={{ color: "#2563eb" }} /> Filter Period:
          </span>
          <div className="be-duration-group">
            {KPI_MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                className={`be-duration-btn ${durationMode === m.key ? "active" : ""}`}
                onClick={() => {
                  setDurationMode(m.key);
                  if (m.key === "week") {
                    setTableRef(weekStart(tableRef || today()));
                  }
                }}
              >
                {m.key === "all" ? "All Time" : m.label}
              </button>
            ))}
          </div>
        </div>

        {durationMode !== "all" && (
          <div className="ex-nav-group">
            <button
              type="button"
              className="ex-arrow"
              onClick={() => setTableRef(shiftKpiRef(durationMode, tableRef, -1))}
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
              {tableRange.label}
            </span>
            <button
              type="button"
              className="ex-arrow"
              onClick={() => setTableRef(shiftKpiRef(durationMode, tableRef, 1))}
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
                if (durationMode === "week") {
                  setTableRef(weekStart(today()));
                } else {
                  setTableRef(today());
                }
              }}
            >
              Current
            </button>
            <input
              type="date"
              className="be-input"
              style={{ width: 125, padding: "3px 6px", fontSize: "0.76rem", height: 28 }}
              value={tableRef}
              onChange={(e) => {
                if (!e.target.value) return;
                if (durationMode === "week") {
                  setTableRef(weekStart(e.target.value));
                } else {
                  setTableRef(e.target.value);
                }
              }}
              aria-label="Jump to date"
            />
          </div>
        )}
      </div>

      {/* KPI Stats Bar */}
      <section className="be-stats-grid">
        <div className="be-stat-card">
          <span className="label">Total Invoices • {kpiRange.label}</span>
          <span className="val">{initialLoading ? <span className="cew-skeleton-pill" /> : kpiTotalInvoices}</span>
        </div>
        <div className="be-stat-card">
          <span className="label">Total Billed • {kpiRange.label}</span>
          <span className="val">{initialLoading ? <span className="cew-skeleton-pill" /> : `Tk. ${fmt(kpiTotalBilled)}`}</span>
        </div>
        <div className="be-stat-card paid">
          <span className="label">Total Collected • {kpiRange.label}</span>
          <span className="val">{initialLoading ? <span className="cew-skeleton-pill" /> : `Tk. ${fmt(kpiTotalCollected)}`}</span>
        </div>
      </section>

      {/* Main Entry Form Card */}
      <section className="be-card">
        <div className="be-card-header">
          <h2 className="be-card-title">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--be-primary)" }}>
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            New Sales Entry
          </h2>
          <span style={{ fontSize: "0.82rem", color: "var(--be-text-muted)" }}>
            Fill customer & item information to generate bill & track payment
          </span>
        </div>

        {err && (
          <div style={{ background: "#fee2e2", color: "#b91c1c", padding: "10px 14px", borderRadius: "8px", marginBottom: "16px", fontSize: "0.88rem", fontWeight: 600 }}>
            {err}
          </div>
        )}

        {successMsg && (
          <div style={{ background: "#ecfdf5", color: "#065f46", padding: "10px 14px", borderRadius: "8px", marginBottom: "16px", fontSize: "0.88rem", fontWeight: 600 }}>
            {successMsg}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          onKeyDown={(e) => {
            // Prevent accidental submit when pressing Enter in text/number inputs
            if (e.key === "Enter" && e.target.tagName === "INPUT") {
              e.preventDefault();
            }
          }}
        >
          {/* Section 1: Bill Meta & Customer Info */}
          <div className="be-form-section">
            <div className="be-section-heading" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <span>1. Invoice &amp; Customer Information</span>
              <button
                type="button"
                onClick={() => openMergeModal()}
                style={{
                  background: "#eff6ff",
                  color: "#1e40af",
                  border: "1px solid #bfdbfe",
                  borderRadius: "6px",
                  padding: "4px 10px",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  textTransform: "none",
                  letterSpacing: "normal",
                  transition: "all 0.15s ease",
                }}
                title="Merge duplicate customer accounts created with different phone numbers"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="8.5" cy="7" r="4" />
                  <line x1="18" y1="8" x2="23" y2="13" />
                  <line x1="23" y1="8" x2="18" y2="13" />
                </svg>
                <span>Merge Duplicate Accounts</span>
              </button>
            </div>

            {/* Row 1: Date, Bill No, Mobile No */}
            <div className="be-grid-3" style={{ marginBottom: "14px" }}>
              {/* 1) Date */}
              <div className="be-field-group">
                <label htmlFor="f-date">
                  1) Date <span className="req">*</span>
                </label>
                <input
                  id="f-date"
                  type="date"
                  className="be-input"
                  value={form.bill_date}
                  onChange={(e) => setForm({ ...form, bill_date: e.target.value })}
                  required
                />
              </div>

              {/* 2) Bill No */}
              <div className="be-field-group">
                <label htmlFor="f-billno">
                  2) Bill No.
                </label>
                <input
                  id="f-billno"
                  type="text"
                  className="be-input"
                  placeholder="Enter bill no. (e.g. 101, B-205)"
                  value={form.bill_no}
                  onChange={(e) => setForm({ ...form, bill_no: e.target.value })}
                />
              </div>

              {/* 3) Mobile No */}
              <div className="be-field-group">
                <label htmlFor="f-mobile">
                  3) Mobile No. <span className="req">*</span>
                </label>
                <input
                  id="f-mobile"
                  type="text"
                  className="be-input"
                  placeholder="Enter customer mobile no..."
                  list="mobile-suggestions"
                  value={form.customer_mobile}
                  onChange={(e) => handleMobileChange(e.target.value)}
                  required
                />
                <datalist id="mobile-suggestions">
                  {allKnownCustomerProfiles.map((c) => (
                    <option key={c.customer_id} value={c.mobile}>
                      {c.name ? `${c.name} (${c.customer_id})` : c.customer_id}
                    </option>
                  ))}
                </datalist>
              </div>
            </div>

            {/* Row 2: Customer Name, Customer Address, Customer ID */}
            <div className="be-grid-3">
              {/* 4) Customer Name */}
              <div className="be-field-group">
                <label htmlFor="f-name">
                  4) Customer Name <span className="req">*</span>
                </label>
                <input
                  id="f-name"
                  type="text"
                  className="be-input"
                  placeholder={!form.customer_mobile.trim() ? "Enter mobile no. first..." : "Enter name for this bill"}
                  value={form.customer_name}
                  onChange={(e) => handleCustomerNameChange(e.target.value)}
                  disabled={!form.customer_mobile.trim()}
                  style={{
                    backgroundColor: !form.customer_mobile.trim() ? "#f8fafc" : "#ffffff",
                    cursor: !form.customer_mobile.trim() ? "not-allowed" : "text",
                  }}
                  required
                />
              </div>

              {/* 5) Address */}
              <div className="be-field-group">
                <label htmlFor="f-address">5) Customer Address</label>
                <input
                  id="f-address"
                  type="text"
                  className="be-input"
                  placeholder={!form.customer_mobile.trim() ? "Enter mobile no. first..." : "e.g. Gazipur, Dhaka"}
                  value={form.customer_address}
                  onChange={(e) => setForm({ ...form, customer_address: e.target.value })}
                  disabled={!form.customer_mobile.trim()}
                  style={{
                    backgroundColor: !form.customer_mobile.trim() ? "#f8fafc" : "#ffffff",
                    cursor: !form.customer_mobile.trim() ? "not-allowed" : "text",
                  }}
                />
              </div>

              {/* Customer ID (Auto-Generated) */}
              <div className="be-field-group">
                <label htmlFor="f-cid">
                  Customer ID <span style={{ fontSize: "0.74rem", color: "var(--be-text-muted)" }}>(Auto-Generated)</span>
                </label>
                <input
                  id="f-cid"
                  type="text"
                  className="be-input"
                  placeholder={!form.customer_mobile.trim() ? "Auto-generates with mobile..." : "CID-MM-YYYY-XXXXX"}
                  list="cid-suggestions"
                  value={form.customer_id}
                  onChange={(e) => handleCustomerIdChange(e.target.value)}
                  disabled={!form.customer_mobile.trim()}
                  style={{
                    backgroundColor: !form.customer_mobile.trim() ? "#f8fafc" : "#ffffff",
                    cursor: !form.customer_mobile.trim() ? "not-allowed" : "text",
                    fontFamily: "monospace",
                    fontWeight: 600,
                  }}
                />
                <datalist id="cid-suggestions">
                  {allKnownCustomerProfiles.map((c) => (
                    <option key={c.customer_id} value={c.customer_id}>
                      {c.name ? `${c.name} • ` : ""}{c.mobile || ""}
                    </option>
                  ))}
                </datalist>
              </div>
            </div>

            {/* Existing Customer Profile / History Banner */}
            {customerPastStats && (
              <div
                style={{
                  marginTop: "12px",
                  background: "#ecfdf5",
                  border: "1px solid #a7f3d0",
                  borderRadius: "8px",
                  padding: "10px 14px",
                  fontSize: "0.83rem",
                  color: "#065f46",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "#059669" }}>
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <span>
                    <b>Linked Profile:</b> {form.customer_id || "Customer"} {form.customer_name ? `• ${form.customer_name}` : ""}
                  </span>
                </div>
                <div style={{ display: "inline-flex", gap: "14px", alignItems: "center", flexWrap: "wrap" }}>
                  <span>
                    Last Bill No:{" "}
                    <b style={{ color: "#064e3b", background: "#d1fae5", padding: "1px 7px", borderRadius: "4px", border: "1px solid #a7f3d0" }}>
                      {customerPastStats.lastBillNo}
                    </b>
                    {customerPastStats.lastBillDate && (
                      <span style={{ color: "#047857", fontSize: "0.78rem", marginLeft: "4px" }}>
                        ({customerPastStats.lastBillDate})
                      </span>
                    )}
                  </span>
                  <span>
                    Previous Bills: <b>{customerPastStats.count}</b>
                  </span>
                  <span>
                    Previous Balance:{" "}
                    <b style={{ color: customerPastStats.netDue > 0 ? "#dc2626" : "#059669" }}>
                      {customerPastStats.netDue > 0
                        ? `Due: ৳ ${fmt(customerPastStats.netDue)}`
                        : customerPastStats.netDue < 0
                        ? `Adv: ৳ ${fmt(Math.abs(customerPastStats.netDue))}`
                        : "Fully Paid"}
                    </b>
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Items Table (Multiple Items) */}
          <div className="be-form-section">
            <div className="be-section-heading">
              <span>6. Item Breakdown (Item Name, Note, Quantity, Unit, Rate, Sub-Total)</span>
            </div>

            <div className="be-items-container">
              <table className="be-items-table">
                <thead>
                  <tr>
                    <th style={{ width: "36px", textAlign: "center" }}>#</th>
                    <th>Item Description</th>
                    <th style={{ width: "170px" }}>Item Note</th>
                    <th style={{ width: "110px" }}>Quantity</th>
                    <th style={{ width: "95px" }}>Unit</th>
                    <th style={{ width: "120px" }}>Rate (৳)</th>
                    <th style={{ width: "135px", textAlign: "right" }}>Sub-Total (৳)</th>
                    <th style={{ width: "45px", textAlign: "center" }}></th>
                  </tr>
                </thead>
                <tbody>
                  {form.items.map((item, idx) => (
                    <tr key={idx} className="be-item-row">
                      <td className="be-item-num-cell">
                        <span className="be-mobile-item-title">Item #{idx + 1}</span>
                        <span className="be-desktop-item-num">{idx + 1}</span>
                      </td>
                      <td className="be-item-desc-cell">
                        <label className="be-item-field-label">Item Description <span className="req">*</span></label>
                        <input
                          type="text"
                          placeholder="Select or type item name..."
                          list="item-presets"
                          value={item.name}
                          onChange={(e) => handleItemFieldChange(idx, "name", e.target.value)}
                        />
                      </td>
                      <td className="be-item-note-cell">
                        <label className="be-item-field-label">Item Note / Specs</label>
                        <input
                          type="text"
                          placeholder="Note / specs / remarks..."
                          value={item.note || ""}
                          onChange={(e) => handleItemFieldChange(idx, "note", e.target.value)}
                        />
                      </td>
                      <td className="be-item-qty-cell">
                        <label className="be-item-field-label">Quantity</label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="e.g. 10"
                          value={item.quantity !== undefined && item.quantity !== "" ? item.quantity : (item.weight || "")}
                          onChange={(e) => handleItemFieldChange(idx, "quantity", e.target.value)}
                        />
                      </td>
                      <td className="be-item-unit-cell">
                        <label className="be-item-field-label">Unit</label>
                        <input
                          type="text"
                          placeholder="e.g. pcs"
                          list="unit-presets"
                          value={item.unit || ""}
                          onChange={(e) => handleItemFieldChange(idx, "unit", e.target.value)}
                        />
                      </td>
                      <td className="be-item-rate-cell">
                        <label className="be-item-field-label">Rate (৳)</label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="e.g. 120"
                          value={item.rate}
                          onChange={(e) => handleItemFieldChange(idx, "rate", e.target.value)}
                        />
                      </td>
                      <td className="be-item-subtotal-cell subtotal-cell">
                        <label className="be-item-field-label">Sub-Total (৳)</label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="0.00"
                          value={item.subtotal}
                          style={{ textAlign: "right", fontWeight: 700 }}
                          onChange={(e) => handleItemFieldChange(idx, "subtotal", e.target.value)}
                        />
                      </td>
                      <td className="be-item-del-cell" style={{ textAlign: "center" }}>
                        {form.items.length > 1 && (
                          <button
                            type="button"
                            className="be-del-row-btn"
                            onClick={() => handleRemoveItem(idx)}
                            title="Delete this item row"
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                            <span className="be-mobile-del-text">Delete</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="be-add-item-bar">
                <button type="button" className="be-btn-add" onClick={handleAddItem}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  Add Another Item Row
                </button>
              </div>

              {/* Datalist for item presets */}
              <datalist id="item-presets">
                {ITEM_PRESETS.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>

              {/* Datalist for unit presets */}
              <datalist id="unit-presets">
                <option value="pcs" />
                <option value="kg" />
                <option value="sft" />
                <option value="rft" />
                <option value="meter" />
                <option value="roll" />
                <option value="box" />
                <option value="trip" />
                <option value="set" />
                <option value="nos" />
                <option value="ton" />
                <option value="bundle" />
                <option value="coil" />
              </datalist>
            </div>
          </div>

          {/* Section 3: Additional Charges (Labour, Transport & Discount) */}
          <div className="be-form-section">
            <div className="be-section-heading">
              <span>7 & 8. Additional Charges & Discount (In Taka / ৳)</span>
            </div>

            <div className="be-charges-bar">
              <div className="be-field-group">
                <label htmlFor="f-labour">7) Labour Charge (BDT)</label>
                <input
                  id="f-labour"
                  type="number"
                  step="any"
                  min="0"
                  className="be-input"
                  placeholder="e.g. 500"
                  value={form.labour_charge}
                  onChange={(e) => setForm({ ...form, labour_charge: e.target.value })}
                />
              </div>

              <div className="be-field-group">
                <label htmlFor="f-transport">8) Transportation Cost (BDT)</label>
                <input
                  id="f-transport"
                  type="number"
                  step="any"
                  min="0"
                  className="be-input"
                  placeholder="e.g. 1500"
                  value={form.transport_cost}
                  onChange={(e) => setForm({ ...form, transport_cost: e.target.value })}
                />
              </div>

              <div className="be-field-group">
                <label htmlFor="f-discount" style={{ color: "#b91c1c", fontWeight: 700 }}>
                  Discount (Less Taka / ৳)
                </label>
                <input
                  id="f-discount"
                  type="number"
                  step="any"
                  min="0"
                  className="be-input"
                  placeholder="e.g. 1000 (Flat amount in Tk)"
                  value={form.discount}
                  onChange={(e) => setForm({ ...form, discount: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Section 4: Total Bill, Client Payment, Due/Advance & In Words */}
          <div className="be-form-section">
            <div className="be-section-heading">
              <span>9, 10 & 11. Bill Calculation, Payment & Balance</span>
            </div>

            <div className="be-calc-summary-grid">
              {/* 9) Total Bill Box */}
              <div className="be-calc-box total-bill-box">
                <div className="be-calc-top-row">
                  <div>
                    <span className="be-calc-title">9) Total Bill (Auto Calculated)</span>
                    {discount > 0 && (
                      <div style={{ fontSize: "0.75rem", color: "#b91c1c", fontWeight: 600, marginTop: "2px" }}>
                        (Discount deducted: -৳ {fmt(discount)})
                      </div>
                    )}
                  </div>
                  <span className="be-calc-amount">৳ {fmt(totalBill)}</span>
                </div>
                <div className="be-words-box">
                  <b>Total Bill in Words:</b>
                  <span>{totalBillInWords}</span>
                </div>
              </div>

              {/* 10) Client Payment Input */}
              <div className="be-calc-box" style={{ justifyContent: "center" }}>
                <div className="be-field-group">
                  <label htmlFor="f-payment" style={{ fontSize: "0.88rem", fontWeight: 700, color: "#1e3a8a" }}>
                    10) Client Payment (BDT)
                  </label>
                  <input
                    id="f-payment"
                    type="number"
                    step="any"
                    min="0"
                    className="be-input"
                    placeholder="Enter received payment (e.g. 20000)"
                    style={{ fontSize: "1.1rem", fontWeight: 700, padding: "10px 14px", borderColor: "#93c5fd" }}
                    value={form.client_payment}
                    onChange={(e) => setForm({ ...form, client_payment: e.target.value })}
                  />
                </div>
              </div>

              {/* 11) Due / Advance Box */}
              <div className={`be-calc-box due-adv-box ${dueAdvance > 0 ? "is-due" : dueAdvance < 0 ? "is-adv" : ""}`}>
                <div className="be-calc-top-row">
                  <div>
                    <span className="be-calc-title">
                      11) {dueAdvance > 0 ? "This Bill Due" : dueAdvance < 0 ? "This Bill Advance" : "This Bill Balance"}
                    </span>
                    {customerPastStats && customerPastStats.netDue !== 0 && (
                      <div
                        style={{
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          marginTop: "4px",
                          color: (customerPastStats.netDue + dueAdvance) > 0 ? "#dc2626" : (customerPastStats.netDue + dueAdvance) < 0 ? "#16a34a" : "#0284c7",
                        }}
                      >
                        Net Total: {(customerPastStats.netDue + dueAdvance) > 0
                          ? `Due ৳ ${fmt(customerPastStats.netDue + dueAdvance)}`
                          : (customerPastStats.netDue + dueAdvance) < 0
                          ? `Adv ৳ ${fmt(Math.abs(customerPastStats.netDue + dueAdvance))}`
                          : "Fully Settled"}
                        <span style={{ fontSize: "0.72rem", color: "#64748b", fontWeight: 500, marginLeft: "5px" }}>
                          (Prev: {customerPastStats.netDue > 0 ? `Due ৳ ${fmt(customerPastStats.netDue)}` : `Adv ৳ ${fmt(Math.abs(customerPastStats.netDue))}`})
                        </span>
                      </div>
                    )}
                  </div>
                  <span className="be-calc-amount">
                    ৳ {fmt(Math.abs(dueAdvance))}
                  </span>
                </div>
                <div className="be-words-box">
                  <b>
                    {dueAdvance > 0 ? "Due Amount in Words:" : dueAdvance < 0 ? "Advance Amount in Words:" : "Status in Words:"}
                  </b>
                  <span>{dueAdvanceInWords}</span>
                </div>
              </div>
            </div>

            {/* Note */}
            <div className="be-field-group" style={{ marginBottom: "16px" }}>
              <label htmlFor="f-note">Remarks / Note (Optional)</label>
              <input
                id="f-note"
                type="text"
                className="be-input"
                placeholder="e.g. Delivery via truck #910, full payment promised within 7 days"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
              />
            </div>
          </div>

          {/* Section 5: Previous Due / Advance Entry */}
          <div
            className="be-prev-entry-card"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{
                  width: 34,
                  height: 34,
                  borderRadius: "8px",
                  background: prevEntry.type === "due" ? "#fee2e2" : "#ecfdf5",
                  color: prevEntry.type === "due" ? "#dc2626" : "#059669",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}>
                  {prevEntry.type === "due" ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="12" y1="18" x2="12" y2="12" />
                      <line x1="9" y1="15" x2="15" y2="15" />
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="4" width="20" height="16" rx="2" />
                      <path d="M7 15h0M2 9.5h20" />
                      <circle cx="16" cy="14" r="1.5" />
                    </svg>
                  )}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "0.98rem", fontWeight: 700, color: "#1e293b", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <span>Previous Due / Advance Entry</span>
                  </h3>
                  <p style={{ margin: "2px 0 0", fontSize: "0.76rem", color: "#64748b" }}>
                    Record an opening balance, past unpaid bill, or prior advance for this customer. It will be posted directly to that date.
                  </p>
                </div>
              </div>

              {/* Customer Target Indicator */}
              {form.customer_mobile.trim() ? (
                <div style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  background: "#ffffff",
                  border: "1px solid #bfdbfe",
                  padding: "5px 12px",
                  borderRadius: "20px",
                  fontSize: "0.78rem",
                  color: "#1e40af",
                  fontWeight: 600,
                  boxShadow: "0 1px 2px rgba(0,0,0,0.04)"
                }}>
                  <span>Customer: <b>{form.customer_name || "Name Pending"}</b></span>
                  <span style={{ color: "#94a3b8" }}>|</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                    </svg>
                    {form.customer_mobile}
                  </span>
                </div>
              ) : (
                <div style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  background: "#fffbeb",
                  border: "1px solid #fde68a",
                  padding: "5px 12px",
                  borderRadius: "20px",
                  fontSize: "0.76rem",
                  color: "#b45309",
                  fontWeight: 600
                }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                  <span>Enter Customer Mobile &amp; Name in Section 1 to assign</span>
                </div>
              )}
            </div>

            {/* Feedback messages */}
            {prevEntryErr && (
              <div style={{ background: "#fee2e2", color: "#991b1b", padding: "8px 12px", borderRadius: "8px", fontSize: "0.82rem", fontWeight: 600, marginBottom: "12px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span>{prevEntryErr}</span>
                <button type="button" onClick={() => setPrevEntryErr("")} style={{ background: "transparent", border: "none", cursor: "pointer", color: "#991b1b", fontWeight: 700 }}>✕</button>
              </div>
            )}

            {prevEntrySuccess && (
              <div style={{ background: "#ecfdf5", color: "#065f46", padding: "8px 12px", borderRadius: "8px", fontSize: "0.82rem", fontWeight: 600, marginBottom: "12px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span>{prevEntrySuccess}</span>
                <button type="button" onClick={() => setPrevEntrySuccess("")} style={{ background: "transparent", border: "none", cursor: "pointer", color: "#065f46", fontWeight: 700 }}>✕</button>
              </div>
            )}

            {/* Input Fields Grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px", alignItems: "flex-end" }}>
              {/* 1. Date */}
              <div className="be-field-group">
                <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155", display: "flex", alignItems: "center", gap: "4px" }}>
                  <span>1) Prev Date</span>
                  <span style={{ color: "#dc2626" }}>*</span>
                </label>
                <input
                  type="date"
                  className="be-input"
                  value={prevEntry.date}
                  onChange={(e) => setPrevEntry({ ...prevEntry, date: e.target.value })}
                  style={{ background: "#ffffff", padding: "8px 10px", fontSize: "0.85rem" }}
                />
              </div>

              {/* 2. Bill No */}
              <div className="be-field-group">
                <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155", display: "flex", alignItems: "center", gap: "4px" }}>
                  <span>2) Prev Bill No.</span>
                  <span style={{ color: "#dc2626" }}>*</span>
                </label>
                <input
                  type="text"
                  className="be-input"
                  placeholder="e.g. 740, B-102, Old Memo"
                  value={prevEntry.bill_no}
                  onChange={(e) => setPrevEntry({ ...prevEntry, bill_no: e.target.value })}
                  style={{ background: "#ffffff", padding: "8px 10px", fontSize: "0.85rem" }}
                />
              </div>

              {/* 3. Type Selection (Due vs Advance) */}
              <div className="be-field-group">
                <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155" }}>
                  3) Type (Due / Advance) <span style={{ color: "#dc2626" }}>*</span>
                </label>
                <div className="be-prev-type-toggle">
                  <button
                    type="button"
                    onClick={() => setPrevEntry({ ...prevEntry, type: "due" })}
                    className={`be-prev-type-btn ${prevEntry.type === "due" ? "is-due" : ""}`}
                  >
                    <span style={{ width: 7, height: 7, borderRadius: "50%", background: prevEntry.type === "due" ? "#dc2626" : "#94a3b8" }} />
                    Due
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrevEntry({ ...prevEntry, type: "advance" })}
                    className={`be-prev-type-btn ${prevEntry.type === "advance" ? "is-adv" : ""}`}
                  >
                    <span style={{ width: 7, height: 7, borderRadius: "50%", background: prevEntry.type === "advance" ? "#059669" : "#94a3b8" }} />
                    Advance
                  </button>
                </div>
              </div>

              {/* 4. Amount */}
              <div className="be-field-group">
                <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155", display: "flex", alignItems: "center", gap: "4px" }}>
                  <span>4) Amount (৳)</span>
                  <span style={{ color: "#dc2626" }}>*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  className="be-input"
                  placeholder="e.g. 5000"
                  value={prevEntry.amount}
                  onChange={(e) => setPrevEntry({ ...prevEntry, amount: e.target.value })}
                  style={{
                    background: "#ffffff",
                    padding: "8px 10px",
                    fontSize: "0.95rem",
                    fontWeight: 700,
                    color: prevEntry.type === "due" ? "#b91c1c" : "#065f46",
                    borderColor: prevEntry.type === "due" ? "#fca5a5" : "#6ee7b7"
                  }}
                />
              </div>

              {/* 5. Optional Note & Action Button */}
              <div style={{ display: "flex", gap: "8px", gridColumn: "1 / -1", marginTop: "4px", flexWrap: "wrap" }}>
                <input
                  type="text"
                  className="be-input"
                  placeholder="Remarks / Note (Optional, e.g. Old manual khata balance)"
                  value={prevEntry.note}
                  onChange={(e) => setPrevEntry({ ...prevEntry, note: e.target.value })}
                  style={{ flex: 1, minWidth: "220px", background: "#ffffff", fontSize: "0.82rem", padding: "8px 12px" }}
                />

                <button
                  type="button"
                  onClick={handleSavePrevEntry}
                  disabled={prevEntryBusy}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "8px 18px",
                    borderRadius: "8px",
                    border: "none",
                    background: prevEntry.type === "due" ? "#dc2626" : "#059669",
                    color: "#ffffff",
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    cursor: prevEntryBusy ? "not-allowed" : "pointer",
                    whiteSpace: "nowrap",
                    boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
                    transition: "all 0.15s ease"
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  {prevEntryBusy ? "Recording..." : `Record Previous ${prevEntry.type === "due" ? "Due" : "Advance"}`}
                </button>
              </div>
            </div>
          </div>

          {/* Section 6: Work Order Forwarding */}
          <div className="be-form-section" style={{ marginBottom: "20px" }}>
            <div
              style={{
                background: addToWorkOrder ? "#f8fafc" : "#ffffff",
                border: "1px solid var(--be-border, #e2e8f0)",
                borderRadius: "10px",
                padding: "16px 18px",
                transition: "all 0.15s ease",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", userSelect: "none" }}>
                  <input
                    type="checkbox"
                    checked={addToWorkOrder}
                    onChange={(e) => setAddToWorkOrder(e.target.checked)}
                    style={{ width: 17, height: 17, cursor: "pointer" }}
                  />
                  <div>
                    <span style={{ fontSize: "0.92rem", fontWeight: 700, color: "#0f172a" }}>
                      Add to Work Order List
                    </span>
                    <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "var(--be-text-muted, #64748b)" }}>
                      Automatically forwards this order to the workshop for fabrication and delivery tracking.
                    </p>
                  </div>
                </label>
                {addToWorkOrder && (
                  <span
                    style={{
                      background: "#eff6ff",
                      color: "#1e40af",
                      padding: "4px 10px",
                      borderRadius: 14,
                      fontSize: "0.76rem",
                      fontWeight: 700,
                      border: "1px solid #bfdbfe",
                    }}
                  >
                    Work Order Enabled
                  </span>
                )}
              </div>

              {addToWorkOrder && (
                <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--be-border, #e2e8f0)" }}>
                  <div className="be-grid-3" style={{ marginBottom: "12px" }}>
                    <div className="be-field-group">
                      <label htmlFor="wo-delivery-date">Target Delivery Date</label>
                      <input
                        id="wo-delivery-date"
                        type="date"
                        className="be-input"
                        value={woDetails.target_delivery_date}
                        onChange={(e) => setWoDetails({ ...woDetails, target_delivery_date: e.target.value })}
                      />
                    </div>

                    <div className="be-field-group">
                      <label htmlFor="wo-site-location">Site / Delivery Location</label>
                      <input
                        id="wo-site-location"
                        type="text"
                        className="be-input"
                        placeholder="e.g. Gazipur Site, 3rd Floor"
                        value={woDetails.site_location}
                        onChange={(e) => setWoDetails({ ...woDetails, site_location: e.target.value })}
                      />
                    </div>

                    <div className="be-field-group">
                      <label htmlFor="wo-priority">Priority</label>
                      <select
                        id="wo-priority"
                        className="be-input"
                        value={woDetails.priority}
                        onChange={(e) => setWoDetails({ ...woDetails, priority: e.target.value })}
                      >
                        <option value="Normal">Normal</option>
                        <option value="High">High</option>
                        <option value="Urgent">Urgent</option>
                      </select>
                    </div>
                  </div>

                  <div className="be-field-group">
                    <label htmlFor="wo-production-notes">Production &amp; Fabrication Instructions</label>
                    <textarea
                      id="wo-production-notes"
                      className="be-input"
                      rows={2}
                      placeholder="e.g. 0.40mm Sheet, Blue, 10ft cut with double bending"
                      value={woDetails.production_notes}
                      onChange={(e) => setWoDetails({ ...woDetails, production_notes: e.target.value })}
                      style={{ resize: "vertical", fontSize: "0.85rem" }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Form Actions */}
          <div className="be-actions-row">
            <button type="submit" className="be-btn be-btn-primary" disabled={busy}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              {busy ? "Saving Entry..." : "Save & Record Bill"}
            </button>

            <button
              type="button"
              className="be-btn be-btn-ghost"
              onClick={() => {
                setForm(defaultForm());
                setErr("");
                setSuccessMsg("");
              }}
            >
              Reset / New Form
            </button>
          </div>
        </form>
      </section>

      {/* Customer Invoices & Ledger Table Section */}
      <section className="be-card be-ledger-section">
        <div className="be-card-header">
          <div>
            <h2 className="be-card-title">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "#2563eb" }}>
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
              Recorded Customer Invoices & Statements ({filteredBills.length})
            </h2>
            <div style={{ fontSize: "0.8rem", color: "var(--be-text-muted)", marginTop: "2px" }}>
              Showing {filteredBills.length} of {bills.length} invoices
              {durationMode !== "all" && ` • (Period: ${tableRange.label})`}
              {balanceFilter === "due" && " • (Filtered: Outstanding Due)"}
              {balanceFilter === "advance" && " • (Filtered: Advance Payment)"}
              {balanceFilter === "paid" && " • (Filtered: Fully Paid)"}
            </div>
          </div>

          <div className="be-toolbar-actions">
            {/* Clear Filter Button placed to the LEFT of Download Excel */}
            {(balanceFilter !== "all" || durationMode !== "all" || Boolean(search.trim())) && (
              <button
                type="button"
                onClick={() => {
                  setBalanceFilter("all");
                  setDurationMode("all");
                  setSearch("");
                }}
                className="be-btn-ghost"
                style={{
                  fontSize: "0.78rem",
                  padding: "6px 10px",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  border: "1px solid #e2e8f0",
                  background: "#fff",
                  borderRadius: "8px",
                  color: "#dc2626",
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                }}
                title="Reset all filters and search"
              >
                <XIcon size={12} /> Clear Filter
              </button>
            )}

            {/* Download PDF Button */}
            <button
              type="button"
              onClick={() => openExcelLanguageModal("auto", null, "pdf")}
              className="be-btn-ghost"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "8px 12px",
                fontSize: "0.8rem",
                borderRadius: "8px",
                fontWeight: 700,
                color: "#b91c1c",
                borderColor: "#fecaca",
                background: "#fef2f2",
                whiteSpace: "nowrap",
                cursor: "pointer",
              }}
              title={`Download ${filteredBills.length} invoices as formatted PDF`}
            >
              <span>Download PDF ({filteredBills.length})</span>
            </button>

            {/* Excel Export Split Button */}
            <div className="be-excel-dropdown-wrap" ref={excelMenuRef}>
              <div style={{ display: "inline-flex", borderRadius: "8px", overflow: "hidden", boxShadow: "0 1px 2px rgba(0,0,0,0.06)" }}>
                {/* Main Download Button: Opens language selection modal */}
                <button
                  type="button"
                  onClick={() => openExcelLanguageModal("auto")}
                  className="be-btn-excel"
                  style={{
                    borderTopRightRadius: 0,
                    borderBottomRightRadius: 0,
                    borderRight: "1px solid rgba(255,255,255,0.25)",
                    padding: "8px 13px",
                  }}
                  title={
                    balanceFilter !== "all" || durationMode !== "all" || Boolean(search.trim())
                      ? `Download currently filtered ${filteredBills.length} invoices to Excel (.xlsx)`
                      : `Download all ${bills.length} invoices to Excel (.xlsx)`
                  }
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  <span>
                    Download Excel
                    <span style={{ opacity: 0.9, fontWeight: 700, fontSize: "0.82rem", marginLeft: "5px" }}>
                      ({filteredBills.length})
                    </span>
                  </span>
                </button>

                {/* Dropdown Options Toggle Arrow */}
                <button
                  type="button"
                  onClick={() => setShowExcelMenu((prev) => !prev)}
                  className="be-btn-excel"
                  style={{
                    borderTopLeftRadius: 0,
                    borderBottomLeftRadius: 0,
                    padding: "8px 9px",
                  }}
                  title="More download options"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
              </div>

              {/* Excel Dropdown Menu */}
              {showExcelMenu && (
                <div className="be-excel-menu">
                  {/* Option 1: Current Filtered View (if any filter is active) */}
                  {(balanceFilter !== "all" || durationMode !== "all" || Boolean(search.trim())) && (
                    <button
                      type="button"
                      onClick={() => openExcelLanguageModal("filtered")}
                      className="be-excel-item highlight"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                      </svg>
                      <div>
                        <span>Download Filtered Invoices ({filteredBills.length})</span>
                        <span className="be-excel-item-desc">Exports the currently selected filtered list</span>
                      </div>
                    </button>
                  )}

                  {/* Option 2: Complete Master Report */}
                  <button
                    type="button"
                    onClick={() => openExcelLanguageModal("all")}
                    className={`be-excel-item ${!(balanceFilter !== "all" || durationMode !== "all" || Boolean(search.trim())) ? "highlight" : ""}`}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="8" y1="13" x2="16" y2="13" />
                      <line x1="8" y1="17" x2="16" y2="17" />
                    </svg>
                    <div>
                      <span>All Invoices Master Report ({bills.length})</span>
                      <span className="be-excel-item-desc">Complete multi-sheet workbook (.xlsx)</span>
                    </div>
                  </button>

                  <div className="be-excel-divider" />

                  {/* Option 3: Due Accounts Only */}
                  <button
                    type="button"
                    onClick={() => openExcelLanguageModal("due")}
                    className="be-excel-item"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    <div>
                      <span>Due Accounts Only ({dueBillsCount})</span>
                      <span className="be-excel-item-desc">All outstanding due accounts</span>
                    </div>
                  </button>

                  {/* Option 4: Advance Accounts Only */}
                  <button
                    type="button"
                    onClick={() => openExcelLanguageModal("advance")}
                    className="be-excel-item"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="16 12 12 8 8 12" />
                      <line x1="12" y1="16" x2="12" y2="8" />
                    </svg>
                    <div>
                      <span>Advance Accounts Only ({advanceBillsCount})</span>
                      <span className="be-excel-item-desc">All advance balance accounts</span>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Search Input */}
            <div style={{ width: "240px", maxWidth: "100%" }}>
              <input
                type="text"
                className="be-input"
                placeholder="Search customer, mobile, ID, bill..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Filter Toolbar Row: Left = Duration Filter, Right = Balance/Status Filter (Strictly Same Row, Middle Aligned) */}
        <div
          className="be-toolbar-row"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "nowrap",
            gap: "8px",
            overflowX: "auto",
            paddingBottom: "2px",
          }}
        >
          {/* Left Side: Duration Filter */}
          <div
            className="ex-period-bar"
            style={{
              marginBottom: 0,
              display: "inline-flex",
              alignItems: "center",
              flexShrink: 0,
              gap: "6px",
            }}
          >
            <div className="be-duration-group" style={{ padding: 2, gap: 2 }}>
              {KPI_MODES.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  style={{ padding: "4px 7px", fontSize: "0.74rem" }}
                  className={`be-duration-btn ${durationMode === m.key ? "active" : ""}`}
                  onClick={() => {
                    setDurationMode(m.key);
                    if (m.key === "week") {
                      setTableRef(weekStart(tableRef || today()));
                    }
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {durationMode !== "all" && (
              <div className="ex-nav-group" style={{ gap: 4 }}>
                <button
                  type="button"
                  className="ex-arrow"
                  style={{ width: 26, height: 26 }}
                  onClick={() => setTableRef(shiftKpiRef(durationMode, tableRef, -1))}
                  aria-label="Previous"
                  title="Previous period"
                >
                  <ChevronLeftIcon size={11} />
                </button>
                <span
                  className="ex-range-label"
                  style={{ fontSize: "0.78rem", minWidth: 120, padding: "0 4px" }}
                >
                  {tableRange.label}
                </span>
                <button
                  type="button"
                  className="ex-arrow"
                  style={{ width: 26, height: 26 }}
                  onClick={() => setTableRef(shiftKpiRef(durationMode, tableRef, 1))}
                  aria-label="Next"
                  title="Next period"
                >
                  <ChevronRightIcon size={11} />
                </button>
                <button
                  type="button"
                  className="be-nav-btn"
                  style={{ fontSize: "0.72rem", padding: "3px 6px" }}
                  onClick={() => {
                    if (durationMode === "week") {
                      setTableRef(weekStart(today()));
                    } else {
                      setTableRef(today());
                    }
                  }}
                  title={durationMode === "week" ? "Current Week (Saturday to Friday)" : undefined}
                >
                  {durationMode === "day"
                    ? "Today"
                    : durationMode === "week"
                    ? "This Week"
                    : durationMode === "month"
                    ? "This Month"
                    : "This Year"}
                </button>
                <input
                  type="date"
                  className="be-input"
                  style={{ width: 115, padding: "2px 4px", fontSize: "0.72rem", height: 26 }}
                  value={tableRef}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    if (durationMode === "week") {
                      setTableRef(weekStart(e.target.value));
                    } else {
                      setTableRef(e.target.value);
                    }
                  }}
                  aria-label="Jump to date"
                />
              </div>
            )}
          </div>

          {/* Right Side: Balance / Status Filter (Compact, same style as duration filter, English only) */}
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              flexShrink: 0,
              marginLeft: "auto",
            }}
          >
            <div className="be-duration-group" style={{ padding: 2, gap: 2 }}>
              <button
                type="button"
                onClick={() => setBalanceFilter("all")}
                style={{ padding: "4px 7px", fontSize: "0.74rem" }}
                className={`be-duration-btn ${balanceFilter === "all" ? "active" : ""}`}
              >
                <span>All Invoices</span>
                <span
                  className="be-pill-badge"
                  style={{ fontSize: "0.65rem", padding: "0 4px", minWidth: 15, height: 15, lineHeight: "15px" }}
                >
                  {durationFilteredBills.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setBalanceFilter("due")}
                style={{ padding: "4px 7px", fontSize: "0.74rem", ...(balanceFilter === "due" ? { color: "#dc2626" } : {}) }}
                className={`be-duration-btn ${balanceFilter === "due" ? "active filter-due" : ""}`}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
                  <svg width="5" height="5" viewBox="0 0 10 10" fill="#dc2626">
                    <circle cx="5" cy="5" r="4.5" />
                  </svg>
                  Due Only
                </span>
                <span
                  className="be-pill-badge due"
                  style={{ fontSize: "0.65rem", padding: "0 4px", minWidth: 15, height: 15, lineHeight: "15px" }}
                >
                  {dueBillsCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setBalanceFilter("advance")}
                style={{ padding: "4px 7px", fontSize: "0.74rem", ...(balanceFilter === "advance" ? { color: "#16a34a" } : {}) }}
                className={`be-duration-btn ${balanceFilter === "advance" ? "active filter-adv" : ""}`}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
                  <svg width="5" height="5" viewBox="0 0 10 10" fill="#16a34a">
                    <circle cx="5" cy="5" r="4.5" />
                  </svg>
                  Advance Only
                </span>
                <span
                  className="be-pill-badge adv"
                  style={{ fontSize: "0.65rem", padding: "0 4px", minWidth: 15, height: 15, lineHeight: "15px" }}
                >
                  {advanceBillsCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setBalanceFilter("paid")}
                style={{ padding: "4px 7px", fontSize: "0.74rem" }}
                className={`be-duration-btn ${balanceFilter === "paid" ? "active" : ""}`}
              >
                <span>Fully Paid</span>
                <span
                  className="be-pill-badge paid"
                  style={{ fontSize: "0.65rem", padding: "0 4px", minWidth: 15, height: 15, lineHeight: "15px" }}
                >
                  {paidBillsCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setBalanceFilter("cancelled")}
                style={{
                  padding: "4px 7px",
                  fontSize: "0.74rem",
                  ...(balanceFilter === "cancelled"
                    ? { background: "#dc2626", color: "#ffffff", borderColor: "#dc2626" }
                    : {}),
                }}
                className={`be-duration-btn ${balanceFilter === "cancelled" ? "active" : ""}`}
              >
                <span>Cancelled</span>
                <span
                  style={{
                    fontSize: "0.65rem",
                    padding: "0 4px",
                    minWidth: 15,
                    height: 15,
                    lineHeight: "15px",
                    borderRadius: 999,
                    background: balanceFilter === "cancelled" ? "rgba(255,255,255,0.22)" : "#fee2e2",
                    color: balanceFilter === "cancelled" ? "#ffffff" : "#b91c1c",
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {cancelledBillsCount}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="be-ledger-table-wrap be-sales-desktop-table" ref={desktopTableWrapRef}>
          <table className="be-ledger-table">
            <thead>
              <tr>
                <th style={{ width: "32px", textAlign: "center", paddingLeft: "6px", paddingRight: "4px" }}>SL</th>
                <th style={{ minWidth: "82px", whiteSpace: "nowrap" }}>Date</th>
                <th style={{ minWidth: "75px", whiteSpace: "nowrap" }}>Bill No</th>
                <th style={{ minWidth: "120px" }}>Customer Name</th>
                <th style={{ minWidth: "135px" }}>Customer ID & Mobile</th>
                <th style={{ textAlign: "right", whiteSpace: "nowrap" }}>Total Bill (৳)</th>
                <th style={{ textAlign: "right", whiteSpace: "nowrap" }}>Payment (৳)</th>
                <th style={{ textAlign: "right", whiteSpace: "nowrap" }}>Due (৳)</th>
                <th style={{ textAlign: "right", whiteSpace: "nowrap" }}>Advance (৳)</th>
                <th style={{ textAlign: "right", whiteSpace: "nowrap" }}>Due Received (৳)</th>
                <th style={{ textAlign: "right", whiteSpace: "nowrap" }}>Remaining Balance (৳)</th>
              </tr>
            </thead>
            <tbody>
              {filteredBills.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ textAlign: "center", padding: "26px", color: "var(--be-text-muted)" }}>
                    No recorded bills found. Fill the form above and click &quot;Save & Record Bill&quot;.
                  </td>
                </tr>
              ) : (
                filteredBills.slice(0, mobileVisibleCount).map((b, idx) => {
                  const totalBill = Number(b.total_bill || 0);
                  const payment = Number(b.client_payment || 0);
                  const dueThisBill = Number(b.dueThisBill || 0);
                  const advanceThisBill = Number(b.advanceThisBill || 0);
                  const dueReceived = Number(b.dueReceived || 0);
                  const invoicePayment = Math.max(0, payment - dueReceived - advanceThisBill);
                  const rBal = b.runningBalance !== undefined ? Number(b.runningBalance) : Number(b.due_advance || 0);
                  const prev = b.prevBalance || 0;
                  const isExpanded = expandedBillId === b.id;
                  const items = Array.isArray(b.items) ? b.items : [];

                  return (
                    <Fragment key={b.id}>
                      <tr
                        onClick={() => setSelectedBillForModal(b)}
                        className={`be-row-interactive ${isExpanded ? "expanded" : ""}`}
                        style={b.status === "cancelled" ? { background: "#fef2f2", opacity: 0.85 } : undefined}
                        title="Click to view full order details in Pop-up"
                      >
                        <td
                          style={{ textAlign: "center", color: "var(--be-text-muted)", fontWeight: 600, paddingLeft: "6px", paddingRight: "4px" }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedBillId((prev) => (prev === b.id ? null : b.id));
                          }}
                          title={isExpanded ? "Collapse dropdown" : "Click to dropdown details underneath"}
                        >
                          <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 3 }}>
                            <span>{idx + 1}</span>
                            <svg
                              width="11"
                              height="11"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              style={{
                                transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                                transition: "transform 0.2s ease",
                                color: isExpanded ? "var(--be-primary)" : "#94a3b8",
                                cursor: "pointer",
                              }}
                            >
                              <polyline points="6 9 12 15 18 9" />
                            </svg>
                          </div>
                        </td>
                        <td style={{ whiteSpace: "nowrap", color: "#475569", fontSize: "0.8rem" }}>{b.bill_date || "—"}</td>
                        <td style={{ fontWeight: 700, color: "#1e293b", whiteSpace: "nowrap" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap" }}>
                            <span>{b.bill_no || "—"}</span>
                            {b.status === "cancelled" && (
                              <span style={{
                                display: "inline-flex",
                                alignItems: "center",
                                fontSize: "0.62rem",
                                fontWeight: 800,
                                background: "#fee2e2",
                                color: "#b91c1c",
                                border: "1px solid #fecaca",
                                borderRadius: "4px",
                                padding: "1px 5px",
                                whiteSpace: "nowrap",
                                letterSpacing: "0.03em",
                              }}>
                                CANCELLED
                              </span>
                            )}
                            {b.is_opening_balance && (
                              <span style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                fontSize: "0.65rem",
                                fontWeight: 700,
                                background: "#f0f9ff",
                                color: "#0369a1",
                                border: "1px solid #bae6fd",
                                borderRadius: "4px",
                                padding: "1px 5px",
                                whiteSpace: "nowrap",
                                letterSpacing: "0.02em",
                              }}>
                                📋 Opening Balance
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, color: "#0f172a" }}>{b.customer_name || "—"}</div>
                          {b.customer_address && (
                            <div style={{ fontSize: "0.74rem", color: "var(--be-text-muted)", lineHeight: 1.25, marginTop: "1px" }}>
                              {b.customer_address}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontFamily: "monospace", fontSize: "0.8rem", fontWeight: 700, color: "#2563eb", whiteSpace: "nowrap" }}>
                            {b.customer_id || "—"}
                          </div>
                          {b.customer_mobile && (
                            <div style={{ fontSize: "0.76rem", color: "var(--be-text-muted)", whiteSpace: "nowrap" }}>
                              {b.customer_mobile}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 700, color: b.status === "cancelled" ? "#94a3b8" : "#0f172a", whiteSpace: "nowrap", textDecoration: b.status === "cancelled" ? "line-through" : "none" }}>
                          ৳ {fmt(totalBill)}
                        </td>
                        <td style={{ textAlign: "right", color: invoicePayment >= 0.005 ? "#059669" : "var(--be-text-muted)", fontWeight: 700, whiteSpace: "nowrap" }}>
                          {invoicePayment >= 0.005 ? `৳ ${fmt(invoicePayment)}` : "—"}
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 700, color: dueThisBill >= 0.005 ? "#dc2626" : "var(--be-text-muted)", whiteSpace: "nowrap" }}>
                          {dueThisBill >= 0.005 ? `৳ ${fmt(dueThisBill)}` : "—"}
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 700, color: advanceThisBill >= 0.005 ? "#059669" : "var(--be-text-muted)", whiteSpace: "nowrap" }}>
                          {advanceThisBill >= 0.005 ? `৳ ${fmt(advanceThisBill)}` : "—"}
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 700, color: dueReceived >= 0.005 ? "#2563eb" : "var(--be-text-muted)", whiteSpace: "nowrap" }}>
                          {dueReceived >= 0.005 ? `৳ ${fmt(dueReceived)}` : "—"}
                          {Number(b.settlementDiscount || 0) >= 0.005 && (
                            <div style={{ fontSize: "0.68rem", fontWeight: 700, color: "#b91c1c", marginTop: 1 }}>
                              +৳ {fmt(b.settlementDiscount)} Disc.
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: "right", verticalAlign: "middle", whiteSpace: "nowrap" }}>
                          <div>
                            <div
                              style={{
                                fontWeight: 800,
                                fontSize: "0.88rem",
                                color: rBal >= 0.005 ? "#dc2626" : rBal <= -0.005 ? "#059669" : "var(--be-text-muted)",
                              }}
                            >
                              {rBal >= 0.005
                                ? `Due: ৳ ${fmt(rBal)}`
                                : rBal <= -0.005
                                ? `Adv: ৳ ${fmt(Math.abs(rBal))}`
                                : "Fully Settled"}
                            </div>

                            {Math.abs(prev) >= 0.005 && (
                              <div
                                style={{
                                  fontSize: "0.7rem",
                                  color: "#64748b",
                                  marginTop: "2px",
                                  lineHeight: 1.2,
                                }}
                                title={`Previous Balance: ${prev >= 0.005 ? `Due ৳ ${fmt(prev)}` : `Adv ৳ ${fmt(Math.abs(prev))}`}`}
                              >
                                <span>
                                  Prev:{" "}
                                  <strong style={{ color: prev >= 0.005 ? "#b91c1c" : "#047857" }}>
                                    {prev >= 0.005 ? `Due ${fmt(prev)}` : `Adv ${fmt(Math.abs(prev))}`}
                                  </strong>
                                </span>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* INLINE DROPDOWN ROW BENEATH ORDER */}
                      {isExpanded && (
                        <tr className="be-inline-expanded-row">
                          <td colSpan={11} style={{ padding: "0", background: "#f8fafc", borderBottom: "2px solid #cbd5e1" }}>
                            <div style={{ padding: "16px 20px", borderLeft: "4px solid #2563eb" }}>
                              {/* Top bar of dropdown */}
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", flexWrap: "wrap", gap: "10px" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                  <span style={{ fontWeight: 800, fontSize: "0.92rem", color: "#0f172a" }}>
                                    Order Items & Statement — Bill #{b.bill_no || "N/A"}
                                  </span>
                                  <span style={{ fontSize: "0.76rem", background: "#e0f2fe", color: "#0369a1", padding: "2px 8px", borderRadius: "12px", fontWeight: 700 }}>
                                    {items.length} {items.length === 1 ? "item" : "items"}
                                  </span>
                                </div>

                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedBillForModal(b)}
                                    className="be-btn-ghost"
                                    style={{ fontSize: "0.78rem", padding: "5px 11px", display: "inline-flex", alignItems: "center", gap: "6px", color: "#2563eb", background: "#eff6ff", borderRadius: "6px", fontWeight: 700, border: "1px solid #bfdbfe", cursor: "pointer" }}
                                  >
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M15 3h6v6" />
                                      <path d="M9 21H3v-6" />
                                      <path d="M21 3l-7 7" />
                                      <path d="M3 21l7-7" />
                                    </svg>
                                    Open Pop-up Modal
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setExpandedBillId(null)}
                                    className="be-btn-ghost"
                                    style={{ fontSize: "0.76rem", padding: "5px 9px", cursor: "pointer" }}
                                    title="Close dropdown"
                                  >
                                    ✕ Close
                                  </button>
                                </div>
                              </div>

                              {/* Items Table */}
                              {items.length > 0 ? (
                                <div style={{ overflowX: "auto", background: "#ffffff", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "12px" }}>
                                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.82rem" }}>
                                    <thead>
                                      <tr style={{ background: "#f1f5f9", color: "#475569", textAlign: "left", fontSize: "0.72rem", textTransform: "uppercase" }}>
                                        <th style={{ padding: "8px 10px", width: "32px", textAlign: "center" }}>#</th>
                                        <th style={{ padding: "8px 10px" }}>Item Description</th>
                                        <th style={{ padding: "8px 10px", textAlign: "right" }}>Weight</th>
                                        <th style={{ padding: "8px 10px", textAlign: "right" }}>Qty</th>
                                        <th style={{ padding: "8px 10px", textAlign: "right" }}>Rate (৳)</th>
                                        <th style={{ padding: "8px 10px", textAlign: "right" }}>Subtotal (৳)</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {items.map((it, itIdx) => (
                                        <tr key={itIdx} style={{ borderTop: "1px solid #f1f5f9" }}>
                                          <td style={{ padding: "7px 10px", textAlign: "center", color: "#64748b" }}>{itIdx + 1}</td>
                                          <td style={{ padding: "7px 10px", color: "#1e293b" }}>
                                            <div style={{ fontWeight: 700 }}>{it.name || "—"}</div>
                                            {it.note && (
                                              <div style={{ fontSize: "0.72rem", color: "#64748b", marginTop: "1px", fontStyle: "italic" }}>
                                                Note: {it.note}
                                              </div>
                                            )}
                                          </td>
                                          <td style={{ padding: "7px 10px", textAlign: "right", color: "#475569" }}>{it.weight || "—"}</td>
                                          <td style={{ padding: "7px 10px", textAlign: "right", color: "#475569" }}>{it.quantity || "—"}</td>
                                          <td style={{ padding: "7px 10px", textAlign: "right", color: "#475569" }}>{it.rate ? `৳ ${fmt(it.rate)}` : "—"}</td>
                                          <td style={{ padding: "7px 10px", textAlign: "right", fontWeight: 700, color: "#0f172a" }}>
                                            {it.subtotal ? `৳ ${fmt(it.subtotal)}` : "৳ 0.00"}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              ) : (
                                <div style={{ padding: "12px", background: "#ffffff", borderRadius: "8px", border: "1px dashed #cbd5e1", color: "#64748b", fontSize: "0.82rem", marginBottom: "12px" }}>
                                  Direct Payment / Settlement Entry (No individual item rows recorded).
                                </div>
                              )}

                              {/* Summary footer */}
                              <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", justifyContent: "space-between", alignItems: "center", background: "#ffffff", padding: "10px 14px", borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "0.82rem" }}>
                                <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", color: "#475569" }}>
                                  {Number(b.labour_charge || 0) > 0 && (
                                    <div>Labour: <strong style={{ color: "#0f172a" }}>৳ {fmt(b.labour_charge)}</strong></div>
                                  )}
                                  {Number(b.transport_cost || 0) > 0 && (
                                    <div>Transport: <strong style={{ color: "#0f172a" }}>৳ {fmt(b.transport_cost)}</strong></div>
                                  )}
                                  {Number(b.discount || 0) > 0 && (
                                    <div>Discount: <strong style={{ color: "#dc2626" }}>- ৳ {fmt(b.discount)}</strong></div>
                                  )}
                                  {b.note && (
                                    <div style={{ maxWidth: "350px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                      Note: <span style={{ fontStyle: "italic", color: "#1e293b" }}>&quot;{b.note}&quot;</span>
                                    </div>
                                  )}
                                </div>

                                <div style={{ display: "flex", gap: "14px", alignItems: "center" }}>
                                  <div>Total: <strong style={{ color: "#0f172a" }}>৳ {fmt(totalBill)}</strong></div>
                                  <div>Paid: <strong style={{ color: "#059669" }}>৳ {fmt(payment)}</strong></div>
                                  <div>
                                    Balance:{" "}
                                    <strong style={{ color: rBal > 0 ? "#dc2626" : rBal < 0 ? "#059669" : "#64748b" }}>
                                      {rBal > 0 ? `Due ৳ ${fmt(rBal)}` : rBal < 0 ? `Adv ৳ ${fmt(Math.abs(rBal))}` : "Settled"}
                                    </strong>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
              {filteredBills.length > mobileVisibleCount && (
                <tr ref={desktopSentinelRef}>
                  <td colSpan={11} style={{ textAlign: "center", padding: "12px", color: "#64748b", fontSize: "0.78rem", fontWeight: 600 }}>
                    Showing {Math.min(mobileVisibleCount, filteredBills.length)} of {filteredBills.length} entries — scroll down to load more{" "}
                    <button
                      type="button"
                      onClick={() => setMobileVisibleCount(filteredBills.length)}
                      style={{ marginLeft: 8, background: "transparent", border: "none", color: "#2563eb", fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
                    >
                      (Load All)
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
            {filteredBills.length > 0 && (
              <tfoot>
                <tr>
                  <td
                    colSpan={5}
                    style={{
                      textAlign: "right",
                      fontWeight: 800,
                      fontSize: "0.82rem",
                      color: "#334155",
                      padding: "12px 10px",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <span>
                        {balanceFilter !== "all" || durationMode !== "all" || Boolean(search.trim())
                          ? "Filtered Total"
                          : "Overall Total"}
                      </span>
                      <span style={{ fontSize: "0.74rem", background: "#e2e8f0", color: "#475569", padding: "1px 7px", borderRadius: "10px", fontWeight: 700 }}>
                        {filteredTableTotals.count} {filteredTableTotals.count === 1 ? "Bill" : "Bills"}
                      </span>
                      :
                    </span>
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 800, fontSize: "0.9rem", color: "#0f172a", whiteSpace: "nowrap", padding: "12px 8px" }}>
                    ৳ {fmt(filteredTableTotals.totalBill)}
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 800, fontSize: "0.9rem", color: filteredTableTotals.totalInvoicePayment >= 0.005 ? "#059669" : "var(--be-text-muted)", whiteSpace: "nowrap", padding: "12px 8px" }}>
                    {filteredTableTotals.totalInvoicePayment >= 0.005 ? `৳ ${fmt(filteredTableTotals.totalInvoicePayment)}` : "৳ 0.00"}
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 800, fontSize: "0.9rem", color: filteredTableTotals.totalDueThisBill >= 0.005 ? "#dc2626" : "var(--be-text-muted)", whiteSpace: "nowrap", padding: "12px 8px" }}>
                    {filteredTableTotals.totalDueThisBill >= 0.005 ? `৳ ${fmt(filteredTableTotals.totalDueThisBill)}` : "৳ 0.00"}
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 800, fontSize: "0.9rem", color: filteredTableTotals.totalAdvanceThisBill >= 0.005 ? "#059669" : "var(--be-text-muted)", whiteSpace: "nowrap", padding: "12px 8px" }}>
                    {filteredTableTotals.totalAdvanceThisBill >= 0.005 ? `৳ ${fmt(filteredTableTotals.totalAdvanceThisBill)}` : "৳ 0.00"}
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 800, fontSize: "0.9rem", color: filteredTableTotals.totalDueReceived >= 0.005 ? "#2563eb" : "var(--be-text-muted)", whiteSpace: "nowrap", padding: "12px 8px" }}>
                    {filteredTableTotals.totalDueReceived >= 0.005 ? `৳ ${fmt(filteredTableTotals.totalDueReceived)}` : "৳ 0.00"}
                  </td>
                  <td style={{ textAlign: "right", verticalAlign: "middle", whiteSpace: "nowrap", padding: "12px 8px" }}>
                    {filteredTableTotals.totalDueBalance >= 0.005 && filteredTableTotals.totalAdvBalance >= 0.005 ? (
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "0.86rem", color: "#dc2626" }}>
                          Due: ৳ {fmt(filteredTableTotals.totalDueBalance)}
                        </div>
                        <div style={{ fontWeight: 700, fontSize: "0.74rem", color: "#059669", marginTop: "1px" }}>
                          Adv: ৳ {fmt(filteredTableTotals.totalAdvBalance)}
                        </div>
                      </div>
                    ) : filteredTableTotals.totalDueBalance >= 0.005 ? (
                      <div style={{ fontWeight: 800, fontSize: "0.88rem", color: "#dc2626" }}>
                        Due: ৳ {fmt(filteredTableTotals.totalDueBalance)}
                      </div>
                    ) : filteredTableTotals.totalAdvBalance >= 0.005 ? (
                      <div style={{ fontWeight: 800, fontSize: "0.88rem", color: "#059669" }}>
                        Adv: ৳ {fmt(filteredTableTotals.totalAdvBalance)}
                      </div>
                    ) : (
                      <div style={{ fontWeight: 800, fontSize: "0.85rem", color: "var(--be-text-muted)" }}>
                        ৳ 0.00
                      </div>
                    )}
                  </td>
                </tr>
                <tr className="be-cash-in-hand-row">
                  <td colSpan={5} style={{ textAlign: "right", fontWeight: 800, fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                    Total Cash in Hand (Sales Collected) :
                  </td>
                  <td colSpan={6} style={{ textAlign: "left", fontWeight: 900, fontSize: "0.94rem", whiteSpace: "nowrap" }}>
                    ৳ {fmt(filteredTableTotals.totalClientPayment)}{" "}
                    <span style={{ fontSize: "0.73rem", fontWeight: 600, color: "#047857", marginLeft: "6px" }}>
                      (Invoice Paid + Due Received + Advance)
                    </span>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Mobile Phone Card View for Recorded Invoices (<= 768px) */}
        <MobileInvoicesList
          filteredBills={filteredBills}
          mobileVisibleCount={mobileVisibleCount}
          setMobileVisibleCount={setMobileVisibleCount}
          mobileSentinelRef={mobileSentinelRef}
          expandedBillId={expandedBillId}
          setExpandedBillId={setExpandedBillId}
          setSelectedBillForModal={setSelectedBillForModal}
          filteredTableTotals={filteredTableTotals}
          isFilterActive={balanceFilter !== "all" || durationMode !== "all" || Boolean(search.trim())}
          fmt={fmt}
        />
      </section>

      {/* ORDER DETAILS POP-UP MODAL (VIEW & EDIT) */}
      {selectedBillForModal && (() => {
        const b = selectedBillForModal;
        const totalBill = Number(b.total_bill || 0);
        const payment = Number(b.client_payment || 0);
        const dueThisBill = Number(b.dueThisBill || 0);
        const advanceThisBill = Number(b.advanceThisBill || 0);
        const dueReceived = Number(b.dueReceived || 0);
        const rBal = b.runningBalance !== undefined ? Number(b.runningBalance) : Number(b.due_advance || 0);
        const prev = b.prevBalance || 0;
        const items = Array.isArray(b.items) ? b.items : [];
        const itemsSubtotal = items.reduce((acc, it) => acc + (Number(it.subtotal) || 0), 0);

        // Edit Mode dynamic auto-calculations
        const editItemsSubtotal = isEditingModal && editModalData
          ? (editModalData.items || []).reduce((sum, it) => sum + (parseFloat(it.subtotal) || 0), 0)
          : 0;
        const editLabour = isEditingModal && editModalData ? parseFloat(editModalData.labour_charge) || 0 : 0;
        const editTransport = isEditingModal && editModalData ? parseFloat(editModalData.transport_cost) || 0 : 0;
        const editDiscount = isEditingModal && editModalData ? parseFloat(editModalData.discount) || 0 : 0;
        const editTotalBill = Math.round(Math.max(0, editItemsSubtotal + editLabour + editTransport - editDiscount) * 100) / 100;
        const editPayment = isEditingModal && editModalData ? Math.round((parseFloat(editModalData.client_payment) || 0) * 100) / 100 : 0;
        let editDueThisBill = 0;
        let editAdvanceThisBill = 0;
        let editDueReceived = 0;
        const editGross = editItemsSubtotal + editLabour + editTransport;
        if (editGross - editDiscount - editPayment >= 0.005) {
          const shortfall = Math.round((editGross - editDiscount - editPayment) * 100) / 100;
          if (prev <= -0.005) {
            const availAdv = Math.abs(prev);
            editDueThisBill = availAdv >= shortfall ? 0 : Math.round((shortfall - availAdv) * 100) / 100;
          } else {
            editDueThisBill = shortfall;
          }
        } else if (editPayment + editDiscount - editGross >= 0.005) {
          const excess = Math.round((editPayment + editDiscount - editGross) * 100) / 100;
          if (prev >= 0.005) {
            editDueReceived = Math.round(Math.min(prev, excess) * 100) / 100;
            editAdvanceThisBill = Math.round(Math.max(0, excess - prev) * 100) / 100;
          } else {
            editAdvanceThisBill = excess;
          }
        }
        let editDueAdvance = Math.round((editGross - editDiscount - editPayment) * 100) / 100;
        if (Math.abs(editDueAdvance) < 0.005) editDueAdvance = 0;
        let editRunningBalance = Math.round(((prev || 0) + editDueAdvance) * 100) / 100;
        if (Math.abs(editRunningBalance) < 0.005) editRunningBalance = 0;

        return (
          <div
            className="be-modal-overlay"
            onClick={async () => {
              if (isEditingModal && !(await askConfirm("Discard unsaved changes?", true))) return;
              setSelectedBillForModal(null);
              setIsEditingModal(false);
              setEditModalData(null);
              setModalEditErr("");
            }}
            style={{ zIndex: 1100 }}
          >
            <div
              className="be-modal-box be-printable-modal"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: "860px",
                width: "95%",
                maxHeight: "92vh",
                display: "flex",
                flexDirection: "column",
                padding: "0",
                borderRadius: "16px",
                overflow: "hidden",
                boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
              }}
            >
              {/* Modal Header */}
              <div
                style={{
                  background: isEditingModal
                    ? "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)"
                    : "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)",
                  color: "#ffffff",
                  padding: "16px 24px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "12px",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                    <span
                      style={{
                        background: isEditingModal ? "#f59e0b" : "rgba(255,255,255,0.15)",
                        color: isEditingModal ? "#000000" : "#ffffff",
                        padding: "2px 8px",
                        borderRadius: "6px",
                        fontSize: "0.72rem",
                        fontWeight: 800,
                        letterSpacing: "0.05em",
                        textTransform: "uppercase",
                      }}
                    >
                      {isEditingModal ? "✏️ Edit Mode" : "Invoice Voucher"}
                    </span>
                    <span style={{ fontSize: "0.82rem", opacity: 0.85 }}>
                      {isEditingModal ? "Auto-Calculating Changes" : `Date: ${b.bill_date || "—"}`}
                    </span>
                    {!isEditingModal && b.created_at && (
                      <span
                        style={{
                          fontSize: "0.74rem",
                          background: "rgba(255,255,255,0.18)",
                          padding: "2px 8px",
                          borderRadius: "6px",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontWeight: 500,
                        }}
                        title="Exact Entry Creation Time"
                      >
                        🕒 Entry Time: {new Date(b.created_at).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true })}
                      </span>
                    )}
                  </div>

                  {isEditingModal ? (
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginTop: "2px" }}>
                      <span style={{ fontSize: "0.9rem", fontWeight: 700 }}>Bill No:</span>
                      <input
                        type="text"
                        className="be-input"
                        style={{ width: "120px", padding: "4px 8px", fontSize: "0.88rem", background: "#ffffff", color: "#0f172a", borderRadius: "6px" }}
                        value={editModalData.bill_no}
                        placeholder="Bill #"
                        onChange={(e) => setEditModalData({ ...editModalData, bill_no: e.target.value })}
                      />
                      <span style={{ fontSize: "0.9rem", fontWeight: 700, marginLeft: "4px" }}>Date:</span>
                      <input
                        type="date"
                        className="be-input"
                        style={{ width: "135px", padding: "4px 8px", fontSize: "0.84rem", background: "#ffffff", color: "#0f172a", borderRadius: "6px" }}
                        value={editModalData.bill_date}
                        onChange={(e) => handleModalDateChange(e.target.value)}
                      />
                    </div>
                  ) : (
                    <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 800, letterSpacing: "-0.02em" }}>
                      Bill #{b.bill_no || "N/A"}
                    </h2>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div
                    style={{
                      padding: "5px 12px",
                      borderRadius: "20px",
                      fontSize: "0.82rem",
                      fontWeight: 800,
                      background: (isEditingModal ? editRunningBalance : rBal) > 0
                        ? "rgba(220, 38, 38, 0.2)"
                        : (isEditingModal ? editRunningBalance : rBal) < 0
                        ? "rgba(16, 185, 129, 0.2)"
                        : "rgba(148, 163, 184, 0.2)",
                      color: (isEditingModal ? editRunningBalance : rBal) > 0
                        ? "#fca5a5"
                        : (isEditingModal ? editRunningBalance : rBal) < 0
                        ? "#6ee7b7"
                        : "#cbd5e1",
                      border: `1px solid ${(isEditingModal ? editRunningBalance : rBal) > 0 ? "rgba(220, 38, 38, 0.4)" : (isEditingModal ? editRunningBalance : rBal) < 0 ? "rgba(16, 185, 129, 0.4)" : "rgba(148, 163, 184, 0.4)"}`,
                    }}
                  >
                    {isEditingModal
                      ? editRunningBalance > 0
                        ? `Live Due: ৳ ${fmt(editRunningBalance)}`
                        : editRunningBalance < 0
                        ? `Live Adv: ৳ ${fmt(Math.abs(editRunningBalance))}`
                        : "Live: Settled"
                      : rBal > 0
                      ? `Due: ৳ ${fmt(rBal)}`
                      : rBal < 0
                      ? `Adv: ৳ ${fmt(Math.abs(rBal))}`
                      : "Fully Settled"}
                  </div>

                  {!isEditingModal && (
                    <button
                      type="button"
                      onClick={() => handleCreateWorkOrderFromBill(b)}
                      disabled={woCreatingFromBill}
                      style={{
                        background: "rgba(245, 158, 11, 0.25)",
                        border: "1px solid rgba(245, 158, 11, 0.45)",
                        color: "#fef3c7",
                        borderRadius: "8px",
                        padding: "6px 12px",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        fontWeight: 700,
                        fontSize: "0.78rem",
                      }}
                      title="Send this order to Work Orders list for factory production"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                        <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
                        <path d="M9 12h6" />
                        <path d="M9 16h6" />
                      </svg>
                      <span>+ Work Order</span>
                    </button>
                  )}

                  {!isEditingModal && (
                    <button
                      type="button"
                      onClick={async () => {
                        const deleted = await handleDelete(b.id, b.bill_no);
                        if (deleted) setSelectedBillForModal(null);
                      }}
                      aria-label="Delete Bill"
                      style={{
                        background: "rgba(239, 68, 68, 0.2)",
                        border: "1px solid rgba(239, 68, 68, 0.35)",
                        color: "#fca5a5",
                        borderRadius: "8px",
                        width: "32px",
                        height: "32px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                      title="Delete Bill"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={async () => {
                      if (isEditingModal && !(await askConfirm("Discard unsaved changes?", true))) return;
                      setSelectedBillForModal(null);
                      setIsEditingModal(false);
                      setEditModalData(null);
                      setModalEditErr("");
                    }}
                    aria-label="Close Bill Details"
                    className="be-modal-close-btn"
                    style={{
                      background: "rgba(255,255,255,0.12)",
                      border: "none",
                      color: "#ffffff",
                      borderRadius: "8px",
                      width: "32px",
                      height: "32px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    title="Close Modal"
                  >
                    <XIcon size={16} />
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div style={{ padding: "18px 24px", overflowY: "auto", flex: 1, display: "flex", flexDirection: "column", gap: "16px" }}>
                {b.status === "cancelled" && (
                  <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", padding: "10px 14px", borderRadius: "8px", fontSize: "0.82rem", display: "flex", flexDirection: "column", gap: 2 }}>
                    <div style={{ fontWeight: 800, letterSpacing: "0.02em" }}>
                      SALE CANCELLED {b.cancelled_at ? `• ${b.cancelled_at}` : ""} {b.cancelled_by ? `by ${b.cancelled_by}` : ""}
                    </div>
                    <div style={{ fontSize: "0.78rem", color: "#b91c1c" }}>
                      {b.cancel_reason ? `Reason: ${b.cancel_reason} • ` : ""}
                      {b.cancel_refund_mode === "keep_advance"
                        ? "Paid amount kept as Customer Advance."
                        : "Excluded from Sales Total, Due, Cash Book & Stock."}
                    </div>
                  </div>
                )}
                {modalEditErr && (
                  <div style={{ background: "#fee2e2", color: "#b91c1c", padding: "10px 14px", borderRadius: "8px", fontSize: "0.84rem", fontWeight: 700 }}>
                    {modalEditErr}
                  </div>
                )}

                {/* Customer Information Card */}
                {isEditingModal ? (
                  <div
                    style={{
                      background: "#fffbeb",
                      border: "1px solid #fde68a",
                      borderRadius: "12px",
                      padding: "14px 16px",
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                      gap: "12px",
                    }}
                  >
                    <div>
                      <label style={{ display: "block", fontSize: "0.72rem", color: "#92400e", textTransform: "uppercase", fontWeight: 800, marginBottom: "3px" }}>
                        Customer Name *
                      </label>
                      <input
                        type="text"
                        className="be-input"
                        value={editModalData.customer_name}
                        onChange={(e) => setEditModalData({ ...editModalData, customer_name: e.target.value })}
                        placeholder="Customer Name"
                        required
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.72rem", color: "#92400e", textTransform: "uppercase", fontWeight: 800, marginBottom: "3px" }}>
                        Mobile Number *
                      </label>
                      <input
                        type="text"
                        className="be-input"
                        value={editModalData.customer_mobile}
                        list="edit-modal-mobile-suggestions"
                        onChange={(e) => handleModalMobileChange(e.target.value)}
                        placeholder="Mobile (e.g. 01712345678)"
                        required
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.72rem", color: "#92400e", textTransform: "uppercase", fontWeight: 800, marginBottom: "3px" }}>
                        Customer ID
                      </label>
                      <input
                        type="text"
                        className="be-input"
                        style={{ fontFamily: "monospace" }}
                        value={editModalData.customer_id}
                        list="edit-modal-cid-suggestions"
                        onChange={(e) => handleModalCustomerIdChange(e.target.value)}
                        placeholder="e.g. CID-10-2026-01712"
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.72rem", color: "#92400e", textTransform: "uppercase", fontWeight: 800, marginBottom: "3px" }}>
                        Address
                      </label>
                      <input
                        type="text"
                        className="be-input"
                        value={editModalData.customer_address}
                        onChange={(e) => setEditModalData({ ...editModalData, customer_address: e.target.value })}
                        placeholder="Customer Address"
                      />
                    </div>

                    {/* Datalists for customer suggestions in edit modal */}
                    <datalist id="edit-modal-mobile-suggestions">
                      {allKnownCustomerProfiles.map((c) => (
                        <option key={c.customer_id} value={c.mobile}>
                          {c.name ? `${c.name} (${c.customer_id})` : c.customer_id}
                        </option>
                      ))}
                    </datalist>
                    <datalist id="edit-modal-cid-suggestions">
                      {allKnownCustomerProfiles.map((c) => (
                        <option key={c.customer_id} value={c.customer_id}>
                          {c.name ? `${c.name} • ` : ""}{c.mobile || ""}
                        </option>
                      ))}
                    </datalist>
                  </div>
                ) : (
                  <div
                    style={{
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderRadius: "12px",
                      padding: "14px 18px",
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                      gap: "14px",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: "0.72rem", color: "#64748b", textTransform: "uppercase", fontWeight: 700, marginBottom: "3px" }}>
                        Customer Name
                      </div>
                      <div style={{ fontSize: "0.95rem", fontWeight: 800, color: "#0f172a" }}>
                        {b.customer_name || "—"}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: "0.72rem", color: "#64748b", textTransform: "uppercase", fontWeight: 700, marginBottom: "3px" }}>
                        Mobile Number
                      </div>
                      <div style={{ fontSize: "0.92rem", fontWeight: 700, color: "#1e293b" }}>
                        {b.customer_mobile || "—"}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: "0.72rem", color: "#64748b", textTransform: "uppercase", fontWeight: 700, marginBottom: "3px" }}>
                        Customer ID
                      </div>
                      <div style={{ fontFamily: "monospace", fontSize: "0.85rem", fontWeight: 700, color: "#2563eb" }}>
                        {b.customer_id || "—"}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: "0.72rem", color: "#64748b", textTransform: "uppercase", fontWeight: 700, marginBottom: "3px" }}>
                        Address
                      </div>
                      <div style={{ fontSize: "0.85rem", color: "#334155" }}>
                        {b.customer_address || "—"}
                      </div>
                    </div>

                    {b.created_at && (
                      <div>
                        <div style={{ fontSize: "0.72rem", color: "#64748b", textTransform: "uppercase", fontWeight: 700, marginBottom: "3px" }}>
                          Entry Date & Time
                        </div>
                        <div style={{ fontSize: "0.84rem", fontWeight: 700, color: "#0f172a" }}>
                          🕒 {new Date(b.created_at).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Items Section */}
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                    <h3 style={{ margin: 0, fontSize: "0.92rem", fontWeight: 800, color: "#1e293b", textTransform: "uppercase", letterSpacing: "0.03em" }}>
                      Ordered Items ({isEditingModal ? editModalData.items.length : items.length})
                    </h3>

                    {isEditingModal && (
                      <button
                        type="button"
                        onClick={handleModalAddItem}
                        className="be-btn-ghost"
                        style={{
                          fontSize: "0.78rem",
                          padding: "4px 10px",
                          color: "#16a34a",
                          background: "#f0fdf4",
                          borderRadius: "6px",
                          fontWeight: 700,
                          border: "1px solid #bbf7d0",
                          cursor: "pointer",
                        }}
                      >
                        + Add Item Row
                      </button>
                    )}
                  </div>

                  {isEditingModal ? (
                    <div style={{ overflowX: "auto", border: "1px solid #cbd5e1", borderRadius: "10px", background: "#ffffff" }}>
                      <datalist id="edit-modal-presets">
                        {ITEM_PRESETS.map((p) => (
                          <option key={p} value={p} />
                        ))}
                      </datalist>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.82rem" }}>
                        <thead>
                          <tr style={{ background: "#f1f5f9", borderBottom: "1px solid #e2e8f0", color: "#475569", textTransform: "uppercase", fontSize: "0.72rem" }}>
                            <th style={{ padding: "8px 10px", width: "30px", textAlign: "center" }}>#</th>
                            <th style={{ padding: "8px 10px", minWidth: "150px" }}>Item Description</th>
                            <th style={{ padding: "8px 10px", width: "135px" }}>Item Note</th>
                            <th style={{ padding: "8px 10px", width: "95px", textAlign: "right" }}>Quantity</th>
                            <th style={{ padding: "8px 10px", width: "80px", textAlign: "center" }}>Unit</th>
                            <th style={{ padding: "8px 10px", width: "85px", textAlign: "right" }}>Rate (৳)</th>
                            <th style={{ padding: "8px 10px", width: "110px", textAlign: "right" }}>Subtotal (৳)</th>
                            <th style={{ padding: "8px 10px", width: "40px", textAlign: "center" }}>✕</th>
                          </tr>
                        </thead>
                        <tbody>
                          {editModalData.items.map((it, i) => (
                            <tr key={i} style={{ borderBottom: "1px solid #f1f5f9" }}>
                              <td style={{ padding: "6px 8px", textAlign: "center", color: "#94a3b8", fontWeight: 700 }}>
                                {i + 1}
                              </td>
                              <td style={{ padding: "6px 8px" }}>
                                <input
                                  type="text"
                                  list="edit-modal-presets"
                                  className="be-input"
                                  style={{ padding: "5px 8px", fontSize: "0.82rem" }}
                                  value={it.name}
                                  placeholder="Item name"
                                  onChange={(e) => handleModalItemChange(i, "name", e.target.value)}
                                />
                              </td>
                              <td style={{ padding: "6px 8px" }}>
                                <input
                                  type="text"
                                  className="be-input"
                                  style={{ padding: "5px 8px", fontSize: "0.82rem" }}
                                  value={it.note || ""}
                                  placeholder="Note / specs"
                                  onChange={(e) => handleModalItemChange(i, "note", e.target.value)}
                                />
                              </td>
                              <td style={{ padding: "6px 8px" }}>
                                <input
                                  type="number"
                                  step="any"
                                  className="be-input"
                                  style={{ padding: "5px 8px", fontSize: "0.82rem", textAlign: "right" }}
                                  value={it.quantity !== undefined && it.quantity !== "" ? it.quantity : (it.weight || "")}
                                  placeholder="0"
                                  onChange={(e) => handleModalItemChange(i, "quantity", e.target.value)}
                                />
                              </td>
                              <td style={{ padding: "6px 8px" }}>
                                <input
                                  type="text"
                                  className="be-input"
                                  list="unit-presets"
                                  style={{ padding: "5px 8px", fontSize: "0.82rem", textAlign: "center" }}
                                  value={it.unit || ""}
                                  placeholder="pcs"
                                  onChange={(e) => handleModalItemChange(i, "unit", e.target.value)}
                                />
                              </td>
                              <td style={{ padding: "6px 8px" }}>
                                <input
                                  type="number"
                                  step="any"
                                  className="be-input"
                                  style={{ padding: "5px 8px", fontSize: "0.82rem", textAlign: "right" }}
                                  value={it.rate}
                                  placeholder="0.00"
                                  onChange={(e) => handleModalItemChange(i, "rate", e.target.value)}
                                />
                              </td>
                              <td style={{ padding: "6px 8px" }}>
                                <input
                                  type="number"
                                  step="any"
                                  className="be-input"
                                  style={{ padding: "5px 8px", fontSize: "0.82rem", textAlign: "right", fontWeight: 700, color: "#0f172a" }}
                                  value={it.subtotal}
                                  placeholder="0.00"
                                  onChange={(e) => handleModalItemChange(i, "subtotal", e.target.value)}
                                />
                              </td>
                              <td style={{ padding: "6px 8px", textAlign: "center" }}>
                                <button
                                  type="button"
                                  onClick={() => handleModalRemoveItem(i)}
                                  disabled={editModalData.items.length <= 1}
                                  className="be-del-row-btn"
                                  style={{ width: "26px", height: "26px", opacity: editModalData.items.length <= 1 ? 0.3 : 1 }}
                                  title="Remove item row"
                                >
                                  ✕
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : items.length === 0 ? (
                    <div style={{ padding: "18px", textAlign: "center", background: "#f8fafc", borderRadius: "10px", border: "1px dashed #cbd5e1", color: "#64748b", fontSize: "0.85rem" }}>
                      Direct Payment / Settlement Entry (No individual item rows recorded).
                    </div>
                  ) : (
                    <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: "10px", background: "#ffffff" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.84rem" }}>
                        <thead>
                          <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", color: "#475569", textTransform: "uppercase", fontSize: "0.72rem" }}>
                            <th style={{ padding: "9px 12px", width: "35px", textAlign: "center" }}>#</th>
                            <th style={{ padding: "9px 12px", textAlign: "left" }}>Item Description</th>
                            <th style={{ padding: "9px 12px", textAlign: "right" }}>Quantity</th>
                            <th style={{ padding: "9px 12px", textAlign: "center" }}>Unit</th>
                            <th style={{ padding: "9px 12px", textAlign: "right" }}>Rate (৳)</th>
                            <th style={{ padding: "9px 12px", textAlign: "right" }}>Subtotal (৳)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {items.map((it, i) => (
                            <tr key={i} style={{ borderBottom: i === items.length - 1 ? "none" : "1px solid #f1f5f9" }}>
                              <td style={{ padding: "9px 12px", textAlign: "center", color: "#94a3b8", fontWeight: 600 }}>{i + 1}</td>
                              <td style={{ padding: "9px 12px", color: "#0f172a" }}>
                                <div style={{ fontWeight: 700 }}>{it.name || "—"}</div>
                                {it.note && (
                                  <div style={{ fontSize: "0.76rem", color: "#64748b", marginTop: "2px", display: "inline-flex", alignItems: "center", gap: 4, background: "#f8fafc", padding: "1px 6px", borderRadius: "4px", border: "1px solid #e2e8f0" }}>
                                    <span style={{ color: "#94a3b8" }}>Note:</span> {it.note}
                                  </div>
                                )}
                              </td>
                              <td style={{ padding: "9px 12px", textAlign: "right", color: "#475569" }}>{it.quantity !== undefined && it.quantity !== "" ? it.quantity : (it.weight || "—")}</td>
                              <td style={{ padding: "9px 12px", textAlign: "center", color: "#475569" }}>{it.unit || "pcs"}</td>
                              <td style={{ padding: "9px 12px", textAlign: "right", color: "#475569" }}>{it.rate ? `৳ ${fmt(it.rate)}` : "—"}</td>
                              <td style={{ padding: "9px 12px", textAlign: "right", fontWeight: 700, color: "#0f172a" }}>
                                {it.subtotal ? `৳ ${fmt(it.subtotal)}` : "৳ 0.00"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Financial Summary & Breakdown (Live Auto-Calculating) */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "16px" }}>
                  {/* Left: Charges Breakdown */}
                  <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.85rem" }}>
                    <div style={{ fontSize: "0.74rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase", borderBottom: "1px solid #f1f5f9", paddingBottom: "6px" }}>
                      Bill Calculation {isEditingModal && <span style={{ color: "#16a34a" }}>• (Auto-Computed)</span>}
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "#475569" }}>
                      <span>Items Subtotal:</span>
                      <span style={{ fontWeight: 700, color: "#0f172a" }}>
                        ৳ {fmt(isEditingModal ? editItemsSubtotal : itemsSubtotal)}
                      </span>
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "#475569" }}>
                      <span>Labour Charge (+):</span>
                      {isEditingModal ? (
                        <input
                          type="number"
                          step="any"
                          className="be-input"
                          style={{ width: "110px", padding: "4px 8px", fontSize: "0.82rem", textAlign: "right" }}
                          value={editModalData.labour_charge}
                          placeholder="0.00"
                          onChange={(e) => setEditModalData({ ...editModalData, labour_charge: e.target.value })}
                        />
                      ) : (
                        <span style={{ fontWeight: 600, color: "#0f172a" }}>৳ {fmt(b.labour_charge)}</span>
                      )}
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "#475569" }}>
                      <span>Transport Cost (+):</span>
                      {isEditingModal ? (
                        <input
                          type="number"
                          step="any"
                          className="be-input"
                          style={{ width: "110px", padding: "4px 8px", fontSize: "0.82rem", textAlign: "right" }}
                          value={editModalData.transport_cost}
                          placeholder="0.00"
                          onChange={(e) => setEditModalData({ ...editModalData, transport_cost: e.target.value })}
                        />
                      ) : (
                        <span style={{ fontWeight: 600, color: "#0f172a" }}>৳ {fmt(b.transport_cost)}</span>
                      )}
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "#dc2626" }}>
                      <span>Discount (-):</span>
                      {isEditingModal ? (
                        <input
                          type="number"
                          step="any"
                          className="be-input"
                          style={{ width: "110px", padding: "4px 8px", fontSize: "0.82rem", textAlign: "right", color: "#dc2626" }}
                          value={editModalData.discount}
                          placeholder="0.00"
                          onChange={(e) => setEditModalData({ ...editModalData, discount: e.target.value })}
                        />
                      ) : (
                        <span style={{ fontWeight: 600 }}>- ৳ {fmt(b.discount)}</span>
                      )}
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "8px", borderTop: "1px dashed #cbd5e1", fontSize: "0.95rem", fontWeight: 800, color: "#0f172a" }}>
                      <span>Grand Total Bill:</span>
                      <span style={{ color: "#0f172a", fontSize: "1.05rem" }}>
                        ৳ {fmt(isEditingModal ? editTotalBill : totalBill)}
                      </span>
                    </div>
                  </div>

                  {/* Right: Payment & Balance Status */}
                  <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.85rem" }}>
                    <div style={{ fontSize: "0.74rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase", borderBottom: "1px solid #e2e8f0", paddingBottom: "6px" }}>
                      Payment & Statement {isEditingModal && <span style={{ color: "#16a34a" }}>• (Live)</span>}
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "#059669", fontWeight: 700 }}>
                      <span>Client Payment Received:</span>
                      {isEditingModal ? (
                        <input
                          type="number"
                          step="any"
                          className="be-input"
                          style={{ width: "120px", padding: "4px 8px", fontSize: "0.85rem", textAlign: "right", fontWeight: 700, color: "#059669" }}
                          value={editModalData.client_payment}
                          placeholder="0.00"
                          onChange={(e) => setEditModalData({ ...editModalData, client_payment: e.target.value })}
                        />
                      ) : (
                        <span>৳ {fmt(payment)}</span>
                      )}
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", color: "#dc2626" }}>
                      <span>Due for this bill:</span>
                      <span style={{ fontWeight: 700 }}>
                        ৳ {fmt(isEditingModal ? editDueThisBill : dueThisBill)}
                      </span>
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", color: "#059669" }}>
                      <span>Advance for this bill:</span>
                      <span style={{ fontWeight: 700 }}>
                        ৳ {fmt(isEditingModal ? editAdvanceThisBill : advanceThisBill)}
                      </span>
                    </div>

                    {dueReceived >= 0.005 && (
                      <div style={{ display: "flex", justifyContent: "space-between", color: "#2563eb" }}>
                        <span>Due Received:</span>
                        <span style={{ fontWeight: 700 }}>৳ {fmt(dueReceived)}</span>
                      </div>
                    )}

                    {Math.abs(prev) >= 0.005 && (
                      <div style={{ display: "flex", justifyContent: "space-between", color: "#64748b", fontSize: "0.8rem" }}>
                        <span>Previous Balance:</span>
                        <span style={{ fontWeight: 600, color: prev >= 0.005 ? "#dc2626" : "#059669" }}>
                          {prev >= 0.005 ? `Due ৳ ${fmt(prev)}` : `Adv ৳ ${fmt(Math.abs(prev))}`}
                        </span>
                      </div>
                    )}

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        paddingTop: "8px",
                        borderTop: "1px dashed #cbd5e1",
                        fontSize: "0.95rem",
                        fontWeight: 800,
                        color: (isEditingModal ? editRunningBalance : rBal) >= 0.005
                          ? "#dc2626"
                          : (isEditingModal ? editRunningBalance : rBal) <= -0.005
                          ? "#059669"
                          : "#475569",
                      }}
                    >
                      <span>Final Net Balance:</span>
                      <span>
                        {(isEditingModal ? editRunningBalance : rBal) >= 0.005
                          ? `Due: ৳ ${fmt(isEditingModal ? editRunningBalance : rBal)}`
                          : (isEditingModal ? editRunningBalance : rBal) <= -0.005
                          ? `Adv: ৳ ${fmt(Math.abs(isEditingModal ? editRunningBalance : rBal))}`
                          : "Fully Settled"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Note / Remarks */}
                <div>
                  <label style={{ display: "block", fontSize: "0.74rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase", marginBottom: "4px" }}>
                    Remarks / Special Note
                  </label>
                  {isEditingModal ? (
                    <input
                      type="text"
                      className="be-input"
                      placeholder="Optional remarks or customer notes..."
                      value={editModalData.note}
                      onChange={(e) => setEditModalData({ ...editModalData, note: e.target.value })}
                    />
                  ) : b.note ? (
                    <div style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "10px", padding: "10px 14px", fontSize: "0.84rem", color: "#92400e" }}>
                      {b.note}
                    </div>
                  ) : (
                    <div style={{ fontSize: "0.8rem", color: "#94a3b8", fontStyle: "italic" }}>
                      No note recorded.
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div
                className="be-modal-footer-btns"
                style={{
                  padding: "14px 24px",
                  background: "#f8fafc",
                  borderTop: "1px solid #e2e8f0",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <div style={{ fontSize: "0.78rem", color: "#64748b" }}>
                  Record ID: #{b.id} {isEditingModal && <span style={{ color: "#d97706", fontWeight: 700 }}>(Unsaved edits)</span>}
                </div>

                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  {isEditingModal ? (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          if (await askConfirm("Discard unsaved changes?", true)) {
                            setIsEditingModal(false);
                            setEditModalData(null);
                            setModalEditErr("");
                          }
                        }}
                        disabled={modalEditBusy}
                        className="be-btn-ghost"
                        style={{
                          padding: "8px 16px",
                          fontSize: "0.84rem",
                          fontWeight: 700,
                          borderRadius: "8px",
                          cursor: "pointer",
                        }}
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveModalEdit}
                        disabled={modalEditBusy}
                        className="be-btn-primary"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 20px",
                          fontSize: "0.84rem",
                          fontWeight: 800,
                          borderRadius: "8px",
                          background: "#059669",
                          cursor: modalEditBusy ? "not-allowed" : "pointer",
                          opacity: modalEditBusy ? 0.7 : 1,
                        }}
                      >
                        <CheckIcon size={15} />
                        {modalEditBusy ? "Saving..." : "Save Changes"}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          const deleted = await handleDelete(b.id, b.bill_no);
                          if (deleted) setSelectedBillForModal(null);
                        }}
                        className="be-btn-ghost"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 14px",
                          fontSize: "0.84rem",
                          fontWeight: 700,
                          borderRadius: "8px",
                          background: "#fef2f2",
                          color: "#dc2626",
                          border: "1px solid #fecaca",
                          cursor: "pointer",
                        }}
                        title="Delete Bill"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                        Delete Bill
                      </button>

                      {b.status === "cancelled" ? (
                        <button
                          type="button"
                          onClick={() => handleRestoreCancelledBill(b)}
                          className="be-btn-ghost"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "8px 14px",
                            fontSize: "0.84rem",
                            fontWeight: 700,
                            borderRadius: "8px",
                            background: "#ecfdf5",
                            color: "#059669",
                            border: "1px solid #a7f3d0",
                            cursor: "pointer",
                          }}
                          title="Restore this cancelled sale back to active"
                        >
                          Restore Sale
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openCancelModal(b)}
                          className="be-btn-ghost"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "8px 14px",
                            fontSize: "0.84rem",
                            fontWeight: 700,
                            borderRadius: "8px",
                            background: "#fff7ed",
                            color: "#c2410c",
                            border: "1px solid #fed7aa",
                            cursor: "pointer",
                          }}
                          title="Mark this sale as Cancelled without deleting it"
                        >
                          Cancel Sale
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="be-btn-ghost"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 14px",
                          fontSize: "0.84rem",
                          fontWeight: 700,
                          borderRadius: "8px",
                          background: "#ffffff",
                          border: "1px solid #cbd5e1",
                          cursor: "pointer",
                        }}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="6 9 6 2 18 2 18 9" />
                          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                          <rect x="6" y="14" width="12" height="8" />
                        </svg>
                        Print Voucher
                      </button>

                      <button
                        type="button"
                        onClick={() => startEditingModal(b)}
                        className="be-btn-ghost"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 16px",
                          fontSize: "0.84rem",
                          fontWeight: 700,
                          borderRadius: "8px",
                          background: "#eff6ff",
                          color: "#2563eb",
                          border: "1px solid #bfdbfe",
                          cursor: "pointer",
                        }}
                        title="Edit this bill's customer info, items, and calculations"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                        Edit Bill
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedBillForModal(null)}
                        className="be-btn-primary"
                        style={{
                          padding: "8px 18px",
                          fontSize: "0.84rem",
                          fontWeight: 700,
                          borderRadius: "8px",
                          cursor: "pointer",
                        }}
                      >
                        Close
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* CUSTOMERS DIRECTORY MODAL (Popup on PC, Dedicated Page on Phone) */}
      {showCustomersModal && (
        <div
          className="be-modal-overlay be-cust-page-mode"
          onClick={closeCustomersDirectoryPage}
        >
          <div
            className="be-modal-box"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: activeCustomerGroup ? "1050px" : "960px" }}
          >
            {/* Modal Header */}
            <div className="be-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                {activeCustomerGroup ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCustomerId(null);
                      if (typeof window !== "undefined" && window.innerWidth <= 768) {
                        const url = new URL(window.location.href);
                        url.searchParams.set("view", "customers");
                        url.searchParams.delete("cid");
                        window.history.pushState({ view: "customers" }, "", url.toString());
                      }
                    }}
                    className="be-back-btn"
                    title="Back to All Customers"
                  >
                    ← Back to All Customers
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={closeCustomersDirectoryPage}
                    className="be-back-btn be-mobile-only-back"
                    title="Back to Sales"
                  >
                    ← Back to Sales
                  </button>
                )}
                <h2 className="be-modal-title">
                  {activeCustomerGroup ? (
                    <>
                      <span>Customer Details:</span>
                      <span className="be-cust-id-pill">{activeCustomerGroup.customerId}</span>
                    </>
                  ) : (
                    <>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                          <circle cx="9" cy="7" r="4" />
                          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                        </svg>
                        All Customers Directory
                      </span>
                      <span style={{ fontSize: "0.85rem", color: "#64748b", fontWeight: 500 }}>
                        ({customerIdGroups.length} unique Customer IDs)
                      </span>
                    </>
                  )}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeCustomersDirectoryPage}
                className="be-modal-close-btn"
                title="Close Modal"
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
              >
                <XIcon size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="be-modal-body">
              {activeCustomerGroup ? (
                /* DETAIL VIEW: Single Customer Profile + All Orders Breakdown */
                <div>
                  {/* Customer Information Banner */}
                  <div className="be-cust-detail-header">
                    <div className="be-cust-detail-info">
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                        <span className="be-cust-id-pill" style={{ fontSize: "0.95rem" }}>
                          {activeCustomerGroup.customerId}
                        </span>
                        <h3 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 800, color: "#0f172a" }}>
                          {activeCustomerGroup.displayName}
                        </h3>
                      </div>

                      {/* Display alternative names if any were recorded */}
                      {activeCustomerGroup.namesList.length > 1 && (
                        <div style={{ fontSize: "0.78rem", color: "#64748b", display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap", marginTop: "3px" }}>
                          <span>Other names on bills:</span>
                          {activeCustomerGroup.namesList
                            .filter((n) => n !== activeCustomerGroup.displayName)
                            .map((altName, i) => (
                              <span
                                key={i}
                                style={{
                                  background: "#f1f5f9",
                                  padding: "2px 7px",
                                  borderRadius: "4px",
                                  border: "1px solid #e2e8f0",
                                  fontWeight: 600,
                                  color: "#334155",
                                }}
                              >
                                {altName}
                              </span>
                            ))}
                        </div>
                      )}

                      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", fontSize: "0.85rem", color: "#475569", marginTop: "5px" }}>
                        {activeCustomerGroup.mobile && (
                          <span style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                            </svg>
                            <strong>{activeCustomerGroup.mobile}</strong>
                          </span>
                        )}
                        {activeCustomerGroup.address && (
                          <span style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                              <circle cx="12" cy="10" r="3" />
                            </svg>
                            {activeCustomerGroup.address}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions: Export Detailed Excel & Delete Customer */}
                    <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={() => handleExportCustomerDetailedExcel(activeCustomerGroup)}
                        className="be-btn-excel"
                        style={{ padding: "9px 15px", fontSize: "0.85rem", fontWeight: 700 }}
                        title="Download complete item-by-item breakdown and order history in Excel (.xlsx)"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="7 10 12 15 17 10" />
                          <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                        Export Orders to Excel
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteCustomer(
                            activeCustomerGroup.customerId,
                            activeCustomerGroup.displayName
                          )
                        }
                        className="be-btn-del-cust"
                        style={{ padding: "9px 15px", fontSize: "0.85rem", fontWeight: 700 }}
                        title="Permanently Delete this Customer ID and all recorded Bills"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                        Delete Customer & History
                      </button>
                    </div>
                  </div>

                  {/* Summary KPI Cards for this Customer */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                      gap: "10px",
                      marginBottom: "20px",
                    }}
                  >
                    <div style={{ background: "#f8fafc", padding: "12px", borderRadius: "10px", border: "1px solid #e2e8f0", textAlign: "center" }}>
                      <small style={{ color: "#64748b", textTransform: "uppercase", fontSize: "0.72rem", fontWeight: 700 }}>Total Invoices</small>
                      <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "#0f172a" }}>{activeCustomerGroup.bills.length}</div>
                    </div>
                    <div style={{ background: "#f8fafc", padding: "12px", borderRadius: "10px", border: "1px solid #e2e8f0", textAlign: "center" }}>
                      <small style={{ color: "#64748b", textTransform: "uppercase", fontSize: "0.72rem", fontWeight: 700 }}>Total Billed</small>
                      <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "#0f172a" }}>৳ {fmt(activeCustomerGroup.totalBilled)}</div>
                    </div>
                    <div style={{ background: "#f0fdf4", padding: "12px", borderRadius: "10px", border: "1px solid #bbf7d0", textAlign: "center" }}>
                      <small style={{ color: "#166534", textTransform: "uppercase", fontSize: "0.72rem", fontWeight: 700 }}>Total Paid</small>
                      <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "#16a34a" }}>৳ {fmt(activeCustomerGroup.totalPaid)}</div>
                    </div>
                    <div
                      style={{
                        background: activeCustomerGroup.netDue > 0 ? "#fef2f2" : activeCustomerGroup.netDue < 0 ? "#eff6ff" : "#f8fafc",
                        padding: "12px",
                        borderRadius: "10px",
                        border: `1px solid ${activeCustomerGroup.netDue > 0 ? "#fecaca" : activeCustomerGroup.netDue < 0 ? "#bfdbfe" : "#e2e8f0"}`,
                        textAlign: "center",
                      }}
                    >
                      <small
                        style={{
                          color: activeCustomerGroup.netDue > 0 ? "#991b1b" : activeCustomerGroup.netDue < 0 ? "#1e40af" : "#64748b",
                          textTransform: "uppercase",
                          fontSize: "0.72rem",
                          fontWeight: 700,
                        }}
                      >
                        Net Status
                      </small>
                      <div
                        style={{
                          fontSize: "1.2rem",
                          fontWeight: 800,
                          color: activeCustomerGroup.netDue > 0 ? "#dc2626" : activeCustomerGroup.netDue < 0 ? "#2563eb" : "#059669",
                        }}
                      >
                        {activeCustomerGroup.netDue > 0
                          ? `Due: ৳ ${fmt(activeCustomerGroup.netDue)}`
                          : activeCustomerGroup.netDue < 0
                          ? `Adv: ৳ ${fmt(Math.abs(activeCustomerGroup.netDue))}`
                          : "Fully Settled"}
                      </div>
                    </div>
                  </div>

                  {/* Orders List & Export Action */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      margin: "0 0 12px",
                      flexWrap: "wrap",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                      <h4 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, color: "#1e293b" }}>
                        Order History ({activeCustomerBills.length} Bills)
                      </h4>
                      <div
                        style={{
                          display: "inline-flex",
                          background: "#f1f5f9",
                          padding: "3px",
                          borderRadius: "8px",
                          gap: "3px",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setCustomerLedgerSort("asc")}
                          style={{
                            padding: "4px 9px",
                            borderRadius: "6px",
                            border: "none",
                            cursor: "pointer",
                            background: customerLedgerSort === "asc" ? "#2563eb" : "transparent",
                            color: customerLedgerSort === "asc" ? "#ffffff" : "#64748b",
                            fontWeight: 700,
                          }}
                        >
                          Oldest First (Ledger)
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomerLedgerSort("desc")}
                          style={{
                            padding: "4px 9px",
                            borderRadius: "6px",
                            border: "none",
                            cursor: "pointer",
                            background: customerLedgerSort === "desc" ? "#2563eb" : "transparent",
                            color: customerLedgerSort === "desc" ? "#ffffff" : "#64748b",
                            fontWeight: 700,
                          }}
                        >
                          Newest First
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleExportCustomerDetailedExcel(activeCustomerGroup)}
                      className="be-btn-excel"
                      style={{ padding: "7px 13px", fontSize: "0.82rem" }}
                      title="Download full itemized order statement to Excel (.xlsx)"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      Export Detailed Excel
                    </button>
                  </div>

                  {activeCustomerBills.length === 0 ? (
                    <div style={{ padding: "30px", textAlign: "center", color: "#64748b", background: "#f8fafc", borderRadius: "10px" }}>
                      No bills recorded yet for this customer ID.
                    </div>
                  ) : (
                    <>
                    <div className="be-cust-ledger-wrap">
                      <table className="be-cust-ledger-table">
                        <thead>
                          <tr>
                            <th style={{ width: "95px" }}>Date</th>
                            <th style={{ width: "95px" }}>Bill No.</th>
                            <th style={{ minWidth: "160px" }}>Item Description</th>
                            <th style={{ width: "85px", textAlign: "right" }}>Quantity</th>
                            <th style={{ width: "70px", textAlign: "center" }}>Unit</th>
                            <th style={{ width: "90px", textAlign: "right" }}>Rate (৳)</th>
                            <th style={{ width: "105px", textAlign: "right" }}>Subtotal (৳)</th>
                            <th style={{ width: "115px", textAlign: "right" }}>Bill Total (৳)</th>
                            <th style={{ width: "105px", textAlign: "right" }}>Payment (৳)</th>
                            <th style={{ width: "135px", textAlign: "right" }}>Remaining Balance</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeCustomerBills.map((b, billIdx) => {
                            const items = parseItems(b.items);
                            const itemsCount = items.length > 0 ? items.length : 1;
                            const isLastBill = billIdx === activeCustomerBills.length - 1;
                            const bal = b.runningBalance !== undefined ? b.runningBalance : (Number(b.due_advance) || 0);
                            const rows = items.length > 0 ? items : [{ name: "", weight: "", quantity: "", rate: "", subtotal: "" }];
                            const billBg = billIdx % 2 === 0 ? "#ffffff" : "#f8fafc";

                            return rows.map((it, idx) => {
                              const isFirstItem = idx === 0;
                              const isLastItemOfBill = idx === rows.length - 1;

                              const hasW = it.weight !== undefined && it.weight !== null && it.weight !== "" && Number(it.weight) > 0;
                              const hasQ = it.quantity !== undefined && it.quantity !== null && it.quantity !== "" && Number(it.quantity) > 0;
                              let displayQty = "—";
                              let displayUnit = it.unit || "—";

                              if (hasW && hasQ) {
                                displayQty = `${it.quantity} (${it.weight} kg)`;
                                displayUnit = it.unit || "pcs";
                              } else if (hasW) {
                                displayQty = it.weight;
                                displayUnit = it.unit || "kg";
                              } else if (hasQ) {
                                displayQty = it.quantity;
                                displayUnit = it.unit || "pcs";
                              }

                              const itemDesc = it.name
                                ? it.name
                                : (items.length === 0
                                  ? (b.note || (Number(b.total_bill) === 0 && Number(b.client_payment) > 0 ? "Payment Received" : "Bill Voucher"))
                                  : "—");

                              const rowBorderBottom = isLastItemOfBill
                                ? (isLastBill ? "none" : "2px solid #cbd5e1")
                                : "1px dashed #e2e8f0";

                              return (
                                <tr
                                  key={`${b.id}-${idx}`}
                                  className="be-ledger-row"
                                  style={{ background: billBg }}
                                >
                                  {/* 1. Date */}
                                  {isFirstItem && (
                                    <td
                                      rowSpan={itemsCount}
                                      style={{
                                        verticalAlign: "top",
                                        padding: "10px 10px",
                                        fontWeight: 600,
                                        color: "#334155",
                                        whiteSpace: "nowrap",
                                        borderRight: "1px solid #e2e8f0",
                                        borderBottom: rowBorderBottom,
                                        background: billBg,
                                      }}
                                    >
                                      {b.bill_date || "—"}
                                    </td>
                                  )}

                                  {/* 2. Bill no. */}
                                  {isFirstItem && (
                                    <td
                                      rowSpan={itemsCount}
                                      style={{
                                        verticalAlign: "top",
                                        padding: "10px 10px",
                                        whiteSpace: "nowrap",
                                        borderRight: "1px solid #e2e8f0",
                                        borderBottom: rowBorderBottom,
                                        background: billBg,
                                      }}
                                    >
                                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setSelectedBillForModal(b);
                                            setIsEditingModal(false);
                                          }}
                                          style={{
                                            background: "none",
                                            border: "none",
                                            padding: 0,
                                            fontWeight: 800,
                                            color: "#1e3a8a",
                                            cursor: "pointer",
                                            fontSize: "0.85rem",
                                            textDecoration: "underline",
                                            textDecorationColor: "#93c5fd",
                                          }}
                                          title="Click to view/edit bill details"
                                        >
                                          #{b.bill_no || b.id}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDelete(b.id, b.bill_no)}
                                          style={{
                                            background: "none",
                                            border: "none",
                                            color: "#ef4444",
                                            cursor: "pointer",
                                            padding: "2px 4px",
                                            borderRadius: "4px",
                                            display: "inline-flex",
                                            alignItems: "center",
                                          }}
                                          title="Delete this Bill"
                                        >
                                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <polyline points="3 6 5 6 21 6" />
                                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                          </svg>
                                        </button>
                                      </div>
                                    </td>
                                  )}

                                  {/* 3. Item Description */}
                                  <td
                                    style={{
                                      verticalAlign: "top",
                                      padding: "8px 10px",
                                      fontWeight: 600,
                                      color: "#1e293b",
                                      borderRight: "1px solid #e2e8f0",
                                      borderBottom: rowBorderBottom,
                                    }}
                                  >
                                    {itemDesc}
                                  </td>

                                  {/* 4. Quantity */}
                                  <td
                                    style={{
                                      verticalAlign: "top",
                                      padding: "8px 10px",
                                      textAlign: "right",
                                      color: "#334155",
                                      fontWeight: 600,
                                      borderRight: "1px solid #e2e8f0",
                                      borderBottom: rowBorderBottom,
                                    }}
                                  >
                                    {displayQty}
                                  </td>

                                  {/* 5. Unit */}
                                  <td
                                    style={{
                                      verticalAlign: "top",
                                      padding: "8px 10px",
                                      textAlign: "center",
                                      color: "#64748b",
                                      fontWeight: 500,
                                      fontSize: "0.78rem",
                                      borderRight: "1px solid #e2e8f0",
                                      borderBottom: rowBorderBottom,
                                    }}
                                  >
                                    {displayUnit !== "—" ? (
                                      <span style={{ background: "#f1f5f9", padding: "1px 6px", borderRadius: "4px", border: "1px solid #e2e8f0" }}>
                                        {displayUnit}
                                      </span>
                                    ) : "—"}
                                  </td>

                                  {/* 6. Rate */}
                                  <td
                                    style={{
                                      verticalAlign: "top",
                                      padding: "8px 10px",
                                      textAlign: "right",
                                      color: "#334155",
                                      fontWeight: 600,
                                      borderRight: "1px solid #e2e8f0",
                                      borderBottom: rowBorderBottom,
                                    }}
                                  >
                                    {it.rate ? `৳ ${fmt(it.rate)}` : "—"}
                                  </td>

                                  {/* 7. Subtotal */}
                                  <td
                                    style={{
                                      verticalAlign: "top",
                                      padding: "8px 10px",
                                      textAlign: "right",
                                      fontWeight: 700,
                                      color: "#0f172a",
                                      borderRight: "1px solid #e2e8f0",
                                      borderBottom: rowBorderBottom,
                                    }}
                                  >
                                    {it.subtotal ? `৳ ${fmt(it.subtotal)}` : "—"}
                                  </td>

                                  {/* 8. Bill Total */}
                                  {isFirstItem && (
                                    <td
                                      rowSpan={itemsCount}
                                      style={{
                                        verticalAlign: "top",
                                        padding: "10px 10px",
                                        textAlign: "right",
                                        fontWeight: 800,
                                        color: "#0f172a",
                                        borderRight: "1px solid #e2e8f0",
                                        borderBottom: rowBorderBottom,
                                        background: billBg,
                                      }}
                                    >
                                      <div>৳ {fmt(b.total_bill)}</div>
                                      {(Number(b.labour_charge) > 0 || Number(b.transport_cost) > 0 || Number(b.discount) > 0) && (
                                        <div style={{ fontSize: "0.7rem", color: "#64748b", marginTop: "3px", lineHeight: "1.25", fontWeight: 500 }}>
                                          {Number(b.labour_charge) > 0 && <div>+ Lab: ৳{fmt(b.labour_charge)}</div>}
                                          {Number(b.transport_cost) > 0 && <div>+ Tr: ৳{fmt(b.transport_cost)}</div>}
                                          {Number(b.discount) > 0 && <div style={{ color: "#059669" }}>- Disc: ৳{fmt(b.discount)}</div>}
                                        </div>
                                      )}
                                    </td>
                                  )}

                                  {/* 9. Payment */}
                                  {isFirstItem && (
                                    <td
                                      rowSpan={itemsCount}
                                      style={{
                                        verticalAlign: "top",
                                        padding: "10px 10px",
                                        textAlign: "right",
                                        fontWeight: 700,
                                        color: Number(b.client_payment) > 0 ? "#059669" : "#94a3b8",
                                        borderRight: "1px solid #e2e8f0",
                                        borderBottom: rowBorderBottom,
                                        background: billBg,
                                      }}
                                    >
                                      ৳ {fmt(b.client_payment)}
                                    </td>
                                  )}

                                  {/* 10. Remaining Balance */}
                                  {isFirstItem && (
                                    <td
                                      rowSpan={itemsCount}
                                      style={{
                                        verticalAlign: "top",
                                        padding: "10px 10px",
                                        textAlign: "right",
                                        borderBottom: rowBorderBottom,
                                        background: billBg,
                                      }}
                                    >
                                      <div
                                        style={{
                                          fontWeight: 800,
                                          fontSize: "0.85rem",
                                          color: bal > 0 ? "#dc2626" : bal < 0 ? "#2563eb" : "#059669",
                                        }}
                                      >
                                        {bal > 0 ? `Due: ৳ ${fmt(bal)}` : bal < 0 ? `Adv: ৳ ${fmt(Math.abs(bal))}` : "Settled"}
                                      </div>
                                      {b.prevBalance !== undefined && b.prevBalance !== 0 && (() => {
                                        const netVal = Number(b.effectiveDueAdvance ?? b.due_advance) || 0;
                                        return (
                                          <div style={{ fontSize: "0.7rem", color: "#64748b", marginTop: "2px" }}>
                                            Net: {netVal > 0 ? `+৳${fmt(netVal)}` : netVal < 0 ? `-৳${fmt(Math.abs(netVal))}` : "৳0"}
                                          </div>
                                        );
                                      })()}
                                    </td>
                                  )}
                                </tr>
                              );
                            });
                          })}
                        </tbody>
                        <tfoot>
                          <tr>
                            <td colSpan={7} style={{ textAlign: "right", color: "#475569", fontWeight: 700, textTransform: "uppercase", fontSize: "0.75rem", letterSpacing: "0.03em" }}>
                              Total ({activeCustomerBills.length} Invoices):
                            </td>
                            <td style={{ textAlign: "right", fontWeight: 800, color: "#0f172a" }}>
                              ৳ {fmt(activeCustomerGroup.totalBilled)}
                            </td>
                            <td style={{ textAlign: "right", fontWeight: 800, color: "#059669" }}>
                              ৳ {fmt(activeCustomerGroup.totalPaid)}
                            </td>
                            <td style={{ textAlign: "right", fontWeight: 800 }}>
                              <span
                                style={{
                                  color: activeCustomerGroup.netDue > 0 ? "#dc2626" : activeCustomerGroup.netDue < 0 ? "#2563eb" : "#059669",
                                }}
                              >
                                {activeCustomerGroup.netDue > 0
                                  ? `Due: ৳ ${fmt(activeCustomerGroup.netDue)}`
                                  : activeCustomerGroup.netDue < 0
                                  ? `Adv: ৳ ${fmt(Math.abs(activeCustomerGroup.netDue))}`
                                  : "Fully Settled"}
                              </span>
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    {/* Mobile Phone Card View for Customer Order History (<= 768px) */}
                    <div className="be-mobile-cust-orders-list">
                      {activeCustomerBills.map((b) => {
                        const items = parseItems(b.items);
                        const bal = b.runningBalance !== undefined ? b.runningBalance : (Number(b.due_advance) || 0);
                        return (
                          <div
                            key={`mc-${b.id}`}
                            className="be-mobile-inv-card"
                            onClick={() => {
                              setSelectedBillForModal(b);
                              setIsEditingModal(false);
                            }}
                          >
                            <div className="be-mobile-inv-top">
                              <span className="be-mobile-inv-billno">
                                #{b.bill_no || b.id}
                              </span>
                              <span className="be-mobile-inv-date">{b.bill_date || "—"}</span>
                            </div>

                            {items.length > 0 ? (
                              <div className="be-mobile-cust-items">
                                {items.map((it, idx) => {
                                  const hasW = it.weight !== undefined && it.weight !== null && it.weight !== "" && Number(it.weight) > 0;
                                  const hasQ = it.quantity !== undefined && it.quantity !== null && it.quantity !== "" && Number(it.quantity) > 0;
                                  const qtyText = hasW && hasQ
                                    ? `${it.quantity} (${it.weight} kg)`
                                    : hasW
                                      ? `${it.weight} ${it.unit || "kg"}`
                                      : hasQ
                                        ? `${it.quantity} ${it.unit || "pcs"}`
                                        : "—";
                                  return (
                                    <div key={idx} className="be-mobile-inv-item-row">
                                      <div>
                                        <strong>{it.name || "Item"}</strong>
                                        <small>
                                          {qtyText} {it.rate ? `× ৳ ${fmt(it.rate)}` : ""}
                                        </small>
                                      </div>
                                      <span>৳ {fmt(it.subtotal || 0)}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div style={{ fontSize: "0.78rem", color: "#64748b", marginBottom: "8px" }}>
                                {b.note || (Number(b.total_bill) === 0 && Number(b.client_payment) > 0 ? "Payment Received" : "Bill Voucher")}
                              </div>
                            )}

                            <div className="be-mobile-inv-metrics" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
                              <div>
                                <small>Total</small>
                                <strong>৳ {fmt(b.total_bill)}</strong>
                              </div>
                              <div>
                                <small>Paid</small>
                                <strong style={{ color: Number(b.client_payment) > 0 ? "#059669" : "#64748b" }}>
                                  ৳ {fmt(b.client_payment)}
                                </strong>
                              </div>
                              <div>
                                <small>Balance</small>
                                <strong style={{ color: bal > 0 ? "#dc2626" : bal < 0 ? "#2563eb" : "#059669" }}>
                                  {bal > 0 ? `Due ৳ ${fmt(bal)}` : bal < 0 ? `Adv ৳ ${fmt(Math.abs(bal))}` : "Settled"}
                                </strong>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    </>
                  )}
                </div>
              ) : (
                /* DIRECTORY LIST VIEW (Customer ID Wise Cards) */
                <div>
                  {/* Search and Filters within Modal */}
                  <div style={{ marginBottom: "16px", display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", gap: "8px", flex: 1, minWidth: "260px" }}>
                      <input
                        type="text"
                        className="be-search-input"
                        placeholder="Search by Customer ID, Name, Phone, or Address..."
                        value={modalSearch}
                        onChange={(e) => setModalSearch(e.target.value)}
                        style={{ flex: 1, padding: "9px 13px", fontSize: "0.88rem" }}
                        autoFocus
                      />
                      {modalSearch && (
                        <button
                          type="button"
                          onClick={() => setModalSearch("")}
                          className="be-back-btn"
                          style={{ margin: 0, padding: "8px 12px" }}
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      {/* Modal Balance Filters */}
                      <div className="be-filter-group">
                        <button
                          type="button"
                          onClick={() => setModalBalanceFilter("all")}
                          className={`be-filter-btn ${modalBalanceFilter === "all" ? "active" : ""}`}
                        >
                          <span>All</span>
                          <span className="be-pill-badge">{customerIdGroups.length}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setModalBalanceFilter("due")}
                          className={`be-filter-btn ${modalBalanceFilter === "due" ? "active filter-due" : ""}`}
                        >
                          <svg width="9" height="9" viewBox="0 0 10 10" style={{ verticalAlign: "middle" }}>
                            <circle cx="5" cy="5" r="4.5" fill="#dc2626" />
                          </svg>
                          <span>Due</span>
                          <span className="be-pill-badge due">{dueCustomersCount}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setModalBalanceFilter("advance")}
                          className={`be-filter-btn ${modalBalanceFilter === "advance" ? "active filter-adv" : ""}`}
                        >
                          <svg width="9" height="9" viewBox="0 0 10 10" style={{ verticalAlign: "middle" }}>
                            <circle cx="5" cy="5" r="4.5" fill="#16a34a" />
                          </svg>
                          <span>Advance</span>
                          <span className="be-pill-badge adv">{advanceCustomersCount}</span>
                        </button>
                      </div>

                      {/* Modal Quick Export Excel */}
                      <button
                        type="button"
                        onClick={() => openExcelLanguageModal(modalBalanceFilter === "all" ? "all" : modalBalanceFilter)}
                        className="be-btn-excel"
                        style={{ padding: "7px 12px", fontSize: "0.8rem" }}
                        title="Download Customers Directory to Excel"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="7 10 12 15 17 10" />
                          <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                        Export Excel
                      </button>
                    </div>
                  </div>

                  {/* Customer Cards Grid */}
                  {filteredCustomerGroups.length === 0 ? (
                    <div style={{ padding: "40px 20px", textAlign: "center", color: "#64748b" }}>
                      No customers match your search query.
                    </div>
                  ) : (
                    <div className="be-cust-grid">
                      {filteredCustomerGroups.map((group) => {
                        const totalBilled = group.totalBilled;
                        const netDue = group.netDue;
                        return (
                          <div key={group.customerId} className="be-cust-card">
                            <div className="be-cust-card-header">
                              <div>
                                <span className="be-cust-id-pill">{group.customerId}</span>
                                <h3 className="be-cust-name">{group.displayName}</h3>
                              </div>
                              <span
                                style={{
                                  fontSize: "0.75rem",
                                  background: "#f1f5f9",
                                  padding: "3px 8px",
                                  borderRadius: "12px",
                                  fontWeight: 700,
                                  color: "#475569",
                                }}
                              >
                                {group.bills.length} {group.bills.length === 1 ? "Bill" : "Bills"}
                              </span>
                            </div>

                            {/* If multiple names were used under this ID */}
                            {group.namesList.length > 1 && (
                              <div style={{ fontSize: "0.74rem", color: "#64748b" }}>
                                Other names: {group.namesList.filter((n) => n !== group.displayName).join(", ")}
                              </div>
                            )}

                            <div className="be-cust-meta">
                              {group.mobile && (
                                <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                                  </svg>
                                  <strong>{group.mobile}</strong>
                                </div>
                              )}
                              {group.address && (
                                <div style={{ display: "flex", alignItems: "center", gap: "5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                                    <circle cx="12" cy="10" r="3" />
                                  </svg>
                                  <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{group.address}</span>
                                </div>
                              )}
                            </div>

                            <div className="be-cust-stats-row">
                              <div className="stat-item">
                                <small>Invoices</small>
                                <b>{group.bills.length}</b>
                              </div>
                              <div className="stat-item">
                                <small>Total Billed</small>
                                <b>৳ {fmt(totalBilled)}</b>
                              </div>
                              <div className={`stat-item ${netDue > 0 ? "due" : ""}`}>
                                <small>{netDue >= 0 ? "Net Due" : "Advance"}</small>
                                <b>৳ {fmt(Math.abs(netDue))}</b>
                              </div>
                            </div>

                            <div className="be-cust-card-actions">
                              <button
                                type="button"
                                onClick={() => setSelectedCustomerId(group.customerId)}
                                className="be-btn-view-details"
                              >
                                <span>View Order Details</span>
                                <span>→</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleExportCustomerDetailedExcel(group, "xlsx")}
                                className="be-btn-excel"
                                style={{ padding: "7px 11px", fontSize: "0.8rem" }}
                                title="Download Excel statement with full item details"
                              >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                  <polyline points="7 10 12 15 17 10" />
                                  <line x1="12" y1="15" x2="12" y2="3" />
                                </svg>
                                Excel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleExportCustomerDetailedExcel(group, "pdf")}
                                className="be-btn-ghost"
                                style={{ padding: "7px 11px", fontSize: "0.8rem", fontWeight: 700, color: "#b91c1c", borderColor: "#fecaca", background: "#fef2f2" }}
                                title="Download PDF statement with full item details"
                              >
                                PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomer(group.customerId, group.displayName)}
                                className="be-btn-del-cust"
                                title="Delete this Customer ID and all Bills"
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="3 6 5 6 21 6" />
                                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                </svg>
                                Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* RECYCLE BIN MODAL */}
      {showRecycleModal && (
        <div
          className="be-modal-overlay"
          onClick={() => setShowRecycleModal(false)}
        >
          <div
            className="be-modal-box"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "1020px" }}
          >
            {/* Modal Header */}
            <div className="be-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <h2 className="be-modal-title" style={{ color: "#be123c" }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                  </svg>
                  Recycle Bin (রিসাইকেল বিন)
                  <span className="be-pill-badge due" style={{ marginLeft: "6px" }}>
                    {recycleBinItems.length} Deleted {recycleBinItems.length === 1 ? "Item" : "Items"}
                  </span>
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowRecycleModal(false)}
                className="be-modal-close-btn"
                title="Close Modal"
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
              >
                <XIcon size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="be-modal-body">
              {/* Toolbar: Search & Bulk Actions */}
              <div className="be-recycle-toolbar">
                <div style={{ display: "flex", gap: "8px", flex: 1, minWidth: "260px" }}>
                  <input
                    type="text"
                    className="be-search-input"
                    placeholder="Search by Bill No, Customer Name, Mobile, or ID..."
                    value={recycleSearch}
                    onChange={(e) => setRecycleSearch(e.target.value)}
                    style={{ flex: 1, padding: "8px 12px", fontSize: "0.85rem" }}
                  />
                  {recycleSearch && (
                    <button
                      type="button"
                      onClick={() => setRecycleSearch("")}
                      className="be-back-btn"
                      style={{ margin: 0, padding: "6px 10px" }}
                    >
                      Clear
                    </button>
                  )}
                </div>

                {recycleBinItems.length > 0 && (
                  <div className="be-recycle-actions">
                    <button
                      type="button"
                      onClick={handleRestoreAll}
                      className="be-btn-restore-all"
                      title="Restore all deleted bills"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="1 4 1 10 7 10" />
                        <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                      </svg>
                      Restore All (সব ফেরত আনুন)
                    </button>

                    {userRole === "admin" && (
                      <button
                        type="button"
                        onClick={handleEmptyRecycleBin}
                        className="be-btn-empty-bin"
                        title="Permanently remove all deleted bills"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                        Empty Recycle Bin (খালি করুন)
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Items List */}
              {filteredRecycleItems.length === 0 ? (
                <div className="be-recycle-empty">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                  <h3>
                    {recycleBinItems.length === 0
                      ? "Recycle Bin is Empty"
                      : "No Matching Deleted Bills Found"}
                  </h3>
                  <p>
                    {recycleBinItems.length === 0
                      ? "কোনো মুছে ফেলা বিল নেই। আপনি কোনো বিল ডিলিট করলে তা প্রথমে এখানে এসে জমা হবে এবং প্রয়োজন অনুযায়ী পুনরুদ্ধার বা স্থায়ীভাবে মুছতে পারবেন।"
                      : "আপনার অনুসন্ধানের সাথে কোনো ডিলিট করা বিলের মিল নেই।"}
                  </p>
                </div>
              ) : (
                <div className="be-recycle-table-wrap">
                  <table className="be-recycle-table">
                    <thead>
                      <tr>
                        <th style={{ width: "35px" }}>#</th>
                        <th>Bill Date</th>
                        <th>Bill No.</th>
                        <th>Customer</th>
                        <th>Items</th>
                        <th style={{ textAlign: "right" }}>Total Bill</th>
                        <th style={{ textAlign: "right" }}>Paid</th>
                        <th style={{ textAlign: "right" }}>Due / Adv</th>
                        <th>Deleted Date & Time</th>
                        <th style={{ textAlign: "center", width: "190px" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRecycleItems.map((b, idx) => {
                        const items = parseItems(b.items);
                        const dueAdv = Number(b.due_advance) || 0;
                        return (
                          <tr key={b.id}>
                            <td style={{ color: "#94a3b8", fontWeight: 600 }}>{idx + 1}</td>
                            <td style={{ whiteSpace: "nowrap" }}>{b.bill_date || "-"}</td>
                            <td>
                              <span style={{ fontWeight: 700, color: "#0f172a" }}>
                                #{b.bill_no || b.id}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: "flex", flexDirection: "column" }}>
                                <span style={{ fontWeight: 700, color: "#1e293b" }}>
                                  {b.customer_name}
                                </span>
                                <div style={{ fontSize: "0.75rem", color: "#64748b", display: "flex", gap: "6px" }}>
                                  {b.customer_id && (
                                    <span className="be-cust-id-pill" style={{ fontSize: "0.7rem", padding: "1px 5px" }}>
                                      {b.customer_id}
                                    </span>
                                  )}
                                  {b.customer_mobile && <span>{b.customer_mobile}</span>}
                                </div>
                              </div>
                            </td>
                            <td>
                              <span style={{ fontSize: "0.8rem", color: "#475569" }}>
                                {items.length} {items.length === 1 ? "Item" : "Items"}
                              </span>
                            </td>
                            <td style={{ textAlign: "right", fontWeight: 700 }}>
                              ৳ {fmt(b.total_bill)}
                            </td>
                            <td style={{ textAlign: "right", color: "#059669" }}>
                              ৳ {fmt(b.client_payment)}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <span
                                style={{
                                  fontWeight: 700,
                                  color: dueAdv > 0 ? "#dc2626" : dueAdv < 0 ? "#2563eb" : "#059669",
                                }}
                              >
                                {dueAdv > 0
                                  ? `Due ৳ ${fmt(dueAdv)}`
                                  : dueAdv < 0
                                  ? `Adv ৳ ${fmt(Math.abs(dueAdv))}`
                                  : "Paid"}
                              </span>
                            </td>
                            <td style={{ fontSize: "0.78rem", color: "#64748b", whiteSpace: "nowrap" }}>
                              {b.deleted_at || "Recent"}
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <div style={{ display: "inline-flex", gap: "6px" }}>
                                <button
                                  type="button"
                                  onClick={() => handleRestoreBill(b.id, b.bill_no)}
                                  className="be-btn-restore"
                                  title="Restore bill to active invoices"
                                >
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="1 4 1 10 7 10" />
                                    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                                  </svg>
                                  Restore
                                </button>
                                {userRole === "admin" && (
                                  <button
                                    type="button"
                                    onClick={() => handlePermanentDeleteBill(b.id, b.bill_no)}
                                    className="be-btn-perm-del"
                                    title="Delete permanently from database"
                                  >
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                      <polyline points="3 6 5 6 21 6" />
                                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                    </svg>
                                    Delete
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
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
                  Choose your preferred language format for this Excel (.xlsx) workbook export:
                </p>

                <div className="excel-lang-options">
                  <button
                    type="button"
                    className="excel-lang-btn bn"
                    onClick={() => {
                      const fmtType = excelLangModal.format || "xlsx";
                      if (excelLangModal.customerGroup) {
                        executeExportCustomerDetailedExcel(excelLangModal.customerGroup, "bn", fmtType);
                      } else {
                        executeExportExcel(excelLangModal.mode, "bn", fmtType);
                      }
                    }}
                  >
                    <span style={{ fontSize: "1.3rem", marginBottom: 4 }}>🇧🇩</span>
                    <strong style={{ fontSize: "0.95rem", color: "#1e3a8a" }}>Bangla</strong>
                    <span className="excel-lang-badge" style={{ background: "#dbeafe", color: "#1e40af" }}>
                      Smart Translation
                    </span>
                  </button>

                  <button
                    type="button"
                    className="excel-lang-btn"
                    onClick={() => {
                      const fmtType = excelLangModal.format || "xlsx";
                      if (excelLangModal.customerGroup) {
                        executeExportCustomerDetailedExcel(excelLangModal.customerGroup, "en", fmtType);
                      } else {
                        executeExportExcel(excelLangModal.mode, "en", fmtType);
                      }
                    }}
                  >
                    <span style={{ fontSize: "1.3rem", marginBottom: 4 }}>🇬🇧</span>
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

      {/* CUSTOMER MERGE MODAL */}
      {mergeModalOpen && (
        <div className="cust-merge-modal-overlay">
          <div className="cust-merge-modal-card">
            {/* Header */}
            <div className="cust-merge-modal-header">
              <div>
                <h2 style={{ fontSize: "1.05rem", fontWeight: 800, margin: 0, color: "#0f172a" }}>
                  Merge Duplicate Customer Accounts
                </h2>
                <p style={{ margin: "3px 0 0", fontSize: "0.78rem", color: "#64748b" }}>
                  Consolidate duplicate accounts created with different phone numbers into one primary customer.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMergeModalOpen(false)}
                style={{ background: "transparent", border: "none", cursor: "pointer", color: "#64748b" }}
              >
                <XIcon size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="cust-merge-modal-body">
              {mergeErr && (
                <div style={{ background: "#fee2e2", border: "1px solid #fecaca", color: "#b91c1c", padding: "8px 12px", borderRadius: 8, fontSize: "0.82rem", fontWeight: 700, marginBottom: 14 }}>
                  {mergeErr}
                </div>
              )}

              {mergeSuccess && (
                <div style={{ background: "#ecfdf5", border: "1px solid #a7f3d0", color: "#065f46", padding: "8px 12px", borderRadius: 8, fontSize: "0.82rem", fontWeight: 700, marginBottom: 14 }}>
                  {mergeSuccess}
                </div>
              )}

              {/* Two Column Grid: Source vs Target */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                {/* Column 1: Source (Duplicate to remove) */}
                <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: 14 }}>
                  <div style={{ fontSize: "0.8rem", fontWeight: 800, color: "#991b1b", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 }}>
                    1. Duplicate Account (To Merge &amp; Archive)
                  </div>
                  <p style={{ fontSize: "0.74rem", color: "#7f1d1d", margin: "0 0 10px" }}>
                    Select the customer record created with the alternate number.
                  </p>

                  <div className="be-field-group">
                    <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#475569" }}>
                      Select Duplicate Customer:
                    </label>
                    <input
                      type="text"
                      className="be-input"
                      placeholder="Type CID, mobile, or name..."
                      list="merge-source-list"
                      value={sourceCid}
                      onChange={(e) => setSourceCid(e.target.value)}
                      style={{ fontSize: "0.82rem", background: "#ffffff" }}
                    />
                    <datalist id="merge-source-list">
                      {allKnownCustomerProfiles.map((c) => (
                        <option key={c.customer_id} value={c.customer_id}>
                          {c.customer_id} • {c.name || "Customer"} • {c.mobile || ""}
                        </option>
                      ))}
                    </datalist>
                  </div>

                  {sourceSummary?.profile ? (
                    <div className="cust-merge-summary-card" style={{ background: "#ffffff", borderColor: "#fca5a5" }}>
                      <div style={{ fontWeight: 800, color: "#0f172a", fontSize: "0.88rem" }}>
                        {sourceSummary.profile.name || "Customer Name"}
                      </div>
                      <div style={{ fontSize: "0.76rem", color: "#475569", marginTop: 2 }}>
                        CID: <b>{sourceSummary.profile.customer_id}</b>
                      </div>
                      <div style={{ fontSize: "0.76rem", color: "#475569" }}>
                        Primary Phone: <b>{sourceSummary.profile.mobile || "N/A"}</b>
                      </div>
                      {sourceSummary.profile.address && (
                        <div style={{ fontSize: "0.74rem", color: "#64748b" }}>
                          Address: {sourceSummary.profile.address}
                        </div>
                      )}
                      <div style={{ marginTop: 8, paddingTop: 6, borderTop: "1px dashed #e2e8f0", display: "flex", justifyContent: "space-between" }}>
                        <span>Bills to transfer: <b>{sourceSummary.billsCount}</b></span>
                        <span style={{ color: sourceSummary.netDue > 0 ? "#dc2626" : "#059669", fontWeight: 700 }}>
                          {sourceSummary.netDue > 0 ? `Due: Tk. ${fmt(sourceSummary.netDue)}` : `Adv: Tk. ${fmt(Math.abs(sourceSummary.netDue))}`}
                        </span>
                      </div>
                    </div>
                  ) : sourceCid ? (
                    <div style={{ fontSize: "0.75rem", color: "#b91c1c", marginTop: 6 }}>
                      No matching customer found for &quot;{sourceCid}&quot;
                    </div>
                  ) : null}
                </div>

                {/* Column 2: Target (Primary to keep) */}
                <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 10, padding: 14 }}>
                  <div style={{ fontSize: "0.8rem", fontWeight: 800, color: "#1e40af", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 }}>
                    2. Primary Account (To Keep as Master)
                  </div>
                  <p style={{ fontSize: "0.74rem", color: "#1e3a8a", margin: "0 0 10px" }}>
                    Select the main customer profile where all bills will be consolidated.
                  </p>

                  <div className="be-field-group">
                    <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#475569" }}>
                      Select Primary Customer:
                    </label>
                    <input
                      type="text"
                      className="be-input"
                      placeholder="Type CID, mobile, or name..."
                      list="merge-target-list"
                      value={targetCid}
                      onChange={(e) => setTargetCid(e.target.value)}
                      style={{ fontSize: "0.82rem", background: "#ffffff" }}
                    />
                    <datalist id="merge-target-list">
                      {allKnownCustomerProfiles.map((c) => (
                        <option key={c.customer_id} value={c.customer_id}>
                          {c.customer_id} • {c.name || "Customer"} • {c.mobile || ""}
                        </option>
                      ))}
                    </datalist>
                  </div>

                  {targetSummary?.profile ? (
                    <div className="cust-merge-summary-card" style={{ background: "#ffffff", borderColor: "#93c5fd" }}>
                      <div style={{ fontWeight: 800, color: "#0f172a", fontSize: "0.88rem" }}>
                        {targetSummary.profile.name || "Customer Name"}
                      </div>
                      <div style={{ fontSize: "0.76rem", color: "#475569", marginTop: 2 }}>
                        CID: <b>{targetSummary.profile.customer_id}</b>
                      </div>
                      <div style={{ fontSize: "0.76rem", color: "#475569" }}>
                        Primary Phone: <b>{targetSummary.profile.mobile || "N/A"}</b>
                      </div>
                      {targetSummary.profile.alt_mobile && (
                        <div style={{ fontSize: "0.74rem", color: "#0369a1" }}>
                          Alt Phone(s): {targetSummary.profile.alt_mobile}
                        </div>
                      )}
                      {targetSummary.profile.address && (
                        <div style={{ fontSize: "0.74rem", color: "#64748b" }}>
                          Address: {targetSummary.profile.address}
                        </div>
                      )}
                      <div style={{ marginTop: 8, paddingTop: 6, borderTop: "1px dashed #e2e8f0", display: "flex", justifyContent: "space-between" }}>
                        <span>Existing bills: <b>{targetSummary.billsCount}</b></span>
                        <span style={{ color: targetSummary.netDue > 0 ? "#dc2626" : "#059669", fontWeight: 700 }}>
                          {targetSummary.netDue > 0 ? `Due: Tk. ${fmt(targetSummary.netDue)}` : `Adv: Tk. ${fmt(Math.abs(targetSummary.netDue))}`}
                        </span>
                      </div>
                    </div>
                  ) : targetCid ? (
                    <div style={{ fontSize: "0.75rem", color: "#1e40af", marginTop: 6 }}>
                      No matching customer found for &quot;{targetCid}&quot;
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Action Plan Summary Box */}
              {sourceSummary?.profile && targetSummary?.profile && (
                <div style={{ marginTop: 16, background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 8, padding: 12 }}>
                  <div style={{ fontSize: "0.78rem", fontWeight: 800, color: "#0f172a", marginBottom: 4 }}>
                    Merge Summary:
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: "0.78rem", color: "#334155", lineHeight: 1.5 }}>
                    <li>
                      <b>{sourceSummary.billsCount} past bill(s)</b> from <b>{sourceSummary.profile.name} ({sourceSummary.profile.customer_id})</b> will be transferred to <b>{targetSummary.profile.name} ({targetSummary.profile.customer_id})</b>.
                    </li>
                    <li>
                      Duplicate phone number <b>{sourceSummary.profile.mobile || "N/A"}</b> will be linked to the primary customer profile as an alternative contact.
                    </li>
                    <li>
                      The duplicate account <b>{sourceSummary.profile.customer_id}</b> will be safely archived.
                    </li>
                  </ul>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="cust-merge-modal-footer">
              <button
                type="button"
                className="be-btn"
                onClick={() => setMergeModalOpen(false)}
                disabled={mergeBusy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="be-btn be-btn-primary"
                onClick={handleExecuteMerge}
                disabled={mergeBusy || !sourceSummary?.profile || !targetSummary?.profile}
                style={{
                  background: "var(--be-primary, #991b1b)",
                  color: "#ffffff",
                  border: "none",
                  padding: "8px 16px",
                  borderRadius: 6,
                  fontWeight: 700,
                  fontSize: "0.82rem",
                  cursor: mergeBusy || !sourceSummary?.profile || !targetSummary?.profile ? "not-allowed" : "pointer",
                }}
              >
                {mergeBusy ? "Merging Accounts..." : "Confirm & Merge Accounts"}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDialog && (
        <div
          className="be-modal-overlay"
          role="dialog"
          aria-modal="true"
          style={{ zIndex: 1300 }}
          onClick={() => {
            confirmDialog.resolve(false);
            setConfirmDialog(null);
          }}
        >
          <div
            className="be-modal-card"
            style={{ maxWidth: 420, padding: "22px 24px", borderRadius: 12, background: "#ffffff", boxShadow: "0 20px 50px rgba(15,23,42,0.28)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: "0 0 10px", fontSize: "1.02rem", fontWeight: 800, color: confirmDialog.danger ? "#991b1b" : "#0f172a" }}>
              {confirmDialog.danger ? "Confirm Action" : "Please Confirm"}
            </h3>
            <p style={{ margin: "0 0 18px", fontSize: "0.88rem", lineHeight: 1.5, color: "#334155", whiteSpace: "pre-line" }}>
              {confirmDialog.message}
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                className="be-btn-ghost"
                onClick={() => {
                  confirmDialog.resolve(false);
                  setConfirmDialog(null);
                }}
                style={{ padding: "8px 14px", borderRadius: 8, fontWeight: 700, fontSize: "0.82rem", cursor: "pointer" }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmDialog.resolve(true);
                  setConfirmDialog(null);
                }}
                style={{
                  background: confirmDialog.danger ? "#dc2626" : "#0f172a",
                  color: "#ffffff",
                  border: "none",
                  padding: "8px 16px",
                  borderRadius: 8,
                  fontWeight: 700,
                  fontSize: "0.82rem",
                  cursor: "pointer",
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            bottom: 20,
            right: 20,
            zIndex: 1400,
            maxWidth: 380,
            padding: "12px 16px",
            borderRadius: 10,
            background: toast.type === "error" ? "#991b1b" : toast.type === "success" ? "#065f46" : "#0f172a",
            color: "#ffffff",
            fontSize: "0.84rem",
            fontWeight: 600,
            boxShadow: "0 10px 30px rgba(15,23,42,0.28)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
            style={{ background: "transparent", border: "none", color: "#ffffff", cursor: "pointer", fontSize: "1rem", lineHeight: 1 }}
          >
            ×
          </button>
        </div>
      )}

      {/* Cancel Sale Modal */}
      {cancelModalBill && (
        <div
          onClick={() => !cancelBusy && setCancelModalBill(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10050,
            background: "rgba(15, 23, 42, 0.55)",
            backdropFilter: "blur(2px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#ffffff",
              borderRadius: 14,
              width: "100%",
              maxWidth: 440,
              padding: "20px 22px",
              boxShadow: "0 20px 45px rgba(15, 23, 42, 0.25)",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 800, color: "#0f172a" }}>
                Cancel Sale — Bill #{cancelModalBill.bill_no || cancelModalBill.id}
              </h3>
              <button
                type="button"
                disabled={cancelBusy}
                onClick={() => setCancelModalBill(null)}
                style={{ background: "transparent", border: "none", cursor: "pointer", color: "#94a3b8", padding: 4 }}
              >
                <XIcon size={18} />
              </button>
            </div>
            <p style={{ margin: "0 0 14px", fontSize: "0.82rem", color: "#64748b", lineHeight: 1.45 }}>
              This bill (৳ {fmt(cancelModalBill.total_bill || 0)}) will remain visible on the Sales page with a{" "}
              <strong style={{ color: "#b91c1c" }}>CANCELLED</strong> status, and its items will be returned to Stock.
            </p>

            <form onSubmit={handleConfirmCancelBill}>
              {Number(cancelModalBill.client_payment || 0) > 0 && (
                <div style={{ marginBottom: 14, padding: "10px 12px", borderRadius: 8, background: "#f8fafc", border: "1px solid #e2e8f0" }}>
                  <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155", marginBottom: 8 }}>
                    Customer Paid ৳ {fmt(cancelModalBill.client_payment)} — How should this payment be handled?
                  </div>
                  <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.8rem", color: "#1e293b", marginBottom: 6, cursor: "pointer" }}>
                    <input
                      type="radio"
                      name="cancelRefundMode"
                      value="refunded"
                      checked={cancelRefundMode === "refunded"}
                      onChange={() => setCancelRefundMode("refunded")}
                    />
                    <span>Money Refunded (Exclude from Cash Book &amp; Customer Balance)</span>
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.8rem", color: "#1e293b", cursor: "pointer" }}>
                    <input
                      type="radio"
                      name="cancelRefundMode"
                      value="keep_advance"
                      checked={cancelRefundMode === "keep_advance"}
                      onChange={() => setCancelRefundMode("keep_advance")}
                    />
                    <span>Keep Paid Amount as Customer Advance (Cash stays in Cash Book)</span>
                  </label>
                </div>
              )}

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, color: "#475569", marginBottom: 5 }}>
                  Cancel Reason (Optional)
                </label>
                <input
                  type="text"
                  className="be-input"
                  style={{ width: "100%", height: 38, fontSize: "0.85rem" }}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Customer cancelled order before delivery"
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button
                  type="button"
                  disabled={cancelBusy}
                  onClick={() => setCancelModalBill(null)}
                  className="be-btn-ghost"
                  style={{ padding: "8px 14px", borderRadius: 8, fontSize: "0.82rem", fontWeight: 700 }}
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={cancelBusy}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 8,
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    background: "#dc2626",
                    color: "#ffffff",
                    border: "none",
                    cursor: cancelBusy ? "not-allowed" : "pointer",
                  }}
                >
                  {cancelBusy ? "Cancelling..." : "Confirm Cancel Sale"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

